import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Repeat,
  MessageCircleQuestion,
  Eye,
  Bookmark,
  CheckCircle2,
  Send,
  X,
  Sparkles,
  FileBarChart2,
  AlertCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../context/AppContext';
import {
  askTeacherDoubt,
  executeJavaSubmission,
  requestTeacherExplanations,
} from '../services/api';
import ProfViz from '../classroom/ProfViz';
import ExecutionVisualizer from '../visualizations/ExecutionVisualizer';

export default function ClassroomPage() {
  const {
    analysisResult,
    setAnalysisResult,
    explanations,
    setExplanations,
    draftCode,
    draftQuestion,
    language,
    savedLessons,
    toggleSaveLesson,
    history,
    markLessonCompleted,
    health,
  } = useApp();

  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showVariables, setShowVariables] = useState(true);
  const [showExplanation, setShowExplanation] = useState(true);
  const [replayPulse, setReplayPulse] = useState(0);
  const [autoBootError, setAutoBootError] = useState('');
  const [booting, setBooting] = useState(false);

  // Contextual Doubt Assistant state
  const [doubtOpen, setDoubtOpen] = useState(false);
  const [doubtInput, setDoubtInput] = useState('');
  const [doubtLineOverride, setDoubtLineOverride] = useState(null);
  const [doubtLoading, setDoubtLoading] = useState(false);
  const [doubtMessages, setDoubtMessages] = useState([]);
  const [teacherEmotionOverride, setTeacherEmotionOverride] = useState(null);

  const bootTriedRef = useRef(false);
  const isTa = language === 'ta';

  // Auto-run current draft code via real execution-service if student navigates straight to /classroom
  useEffect(() => {
    if (analysisResult?.steps?.length > 0 || bootTriedRef.current) return;
    bootTriedRef.current = true;
    setBooting(true);
    (async () => {
      try {
        const execData = await executeJavaSubmission({
          sourceCode: draftCode,
          questionText: draftQuestion,
        });
        setAnalysisResult({ ...execData, sourceCode: draftCode, questionText: draftQuestion });
        if (execData.steps?.length > 0) {
          try {
            const expRes = await requestTeacherExplanations({
              sourceCode: draftCode,
              questionText: draftQuestion,
              steps: execData.steps,
              language,
            });
            setExplanations(expRes.explanations || []);
          } catch {
            setExplanations([]);
          }
        }
      } catch (err) {
        setAutoBootError(
          err.message ||
            'Could not reach Execution Service (http://localhost:8002). Start the Python execution & AI services.'
        );
      } finally {
        setBooting(false);
      }
    })();
  }, [analysisResult, draftCode, draftQuestion, language, setAnalysisResult, setExplanations]);

  const steps = analysisResult?.steps || [];
  const totalSteps = steps.length;
  const currentStep = steps[Math.min(stepIndex, Math.max(0, totalSteps - 1))] || null;
  const sourceLines = (analysisResult?.sourceCode || draftCode).split('\n');

  // Auto-play timer
  useEffect(() => {
    if (!isPlaying || totalSteps === 0) return;
    const intervalMs = Math.max(350, Math.round(1400 / speed));
    const id = setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= totalSteps - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => clearInterval(id);
  }, [isPlaying, speed, totalSteps]);

  // Clear emotion override when stepping
  useEffect(() => {
    setTeacherEmotionOverride(null);
  }, [stepIndex]);

  const activeExplanationObj = explanations.find((e) => e.step === currentStep?.step);
  const localizedExp = activeExplanationObj
    ? activeExplanationObj[language] || activeExplanationObj.en
    : null;

  const teacherEmotion =
    teacherEmotionOverride || localizedExp?.emotion || currentStep?.teacherEmotion || 'explaining';

  const currentLessonKey = analysisResult?.questionText || draftQuestion || 'Java Lesson';
  const isSaved = savedLessons.some((l) => l.title === currentLessonKey);
  const aiModeLabel = health.ai?.activeMode || 'TRACE_RULE_ENGINE';

  function openDoubtForLine(lineNum = null, lineText = null) {
    setIsPlaying(false);
    setDoubtLineOverride(
      lineNum !== null ? { lineNumber: lineNum, lineText: lineText || sourceLines[lineNum - 1] || '' } : null
    );
    setDoubtOpen(true);
  }

  async function handleAskDoubt(e) {
    e?.preventDefault();
    const q = doubtInput.trim();
    if (!q || !currentStep) return;

    const targetLineNum = doubtLineOverride?.lineNumber ?? currentStep.line;
    const targetLineText =
      doubtLineOverride?.lineText ?? (sourceLines[currentStep.line - 1] || currentStep.codeLine || '');

    setDoubtMessages((prev) => [
      ...prev,
      { role: 'student', text: q, line: targetLineNum, step: currentStep.step },
    ]);
    setDoubtInput('');
    setDoubtLoading(true);
    setTeacherEmotionOverride('thinking');

    try {
      const resp = await askTeacherDoubt({
        studentQuestion: q,
        originalQuestion: analysisResult?.questionText || draftQuestion || '',
        sourceCode: analysisResult?.sourceCode || draftCode,
        selectedLine: targetLineText,
        lineNumber: targetLineNum,
        stepNumber: currentStep.step,
        eventType: currentStep.event,
        evaluatedResult: currentStep.evaluatedResult,
        variables: currentStep.variables || {},
        previousEvents: steps.slice(Math.max(0, stepIndex - 4), stepIndex).map((s) => `${s.event}: ${s.expression}`),
        language,
      });

      setDoubtMessages((prev) => [...prev, { role: 'teacher', data: resp }]);
      if (resp.suggestedEmotion) setTeacherEmotionOverride(resp.suggestedEmotion);
    } catch (err) {
      setDoubtMessages((prev) => [
        ...prev,
        {
          role: 'error',
          text: `Could not reach AI Teacher service (:8001). ${err.message}`,
        },
      ]);
      setTeacherEmotionOverride('confused');
    } finally {
      setDoubtLoading(false);
    }
  }

  function handleReplayStep() {
    setReplayPulse((p) => p + 1);
  }

  function handleCompleteLesson() {
    if (history[0]) markLessonCompleted(history[0].id);
    setTeacherEmotionOverride('celebrating');
  }

  if (booting) {
    return (
      <div className="flex min-h-[calc(100vh-65px)] flex-col items-center justify-center p-8 text-center">
        <ProfViz emotion="thinking" size={140} language={language} />
        <h2 className="mt-4 text-xl font-extrabold text-ink">
          {isTa ? 'வகுப்பறை தயாராகிறது...' : 'Setting Up Your Animated Classroom...'}
        </h2>
        <p className="mt-1 text-sm text-slate-600">Running real execution tracer and preparing Prof. Viz...</p>
      </div>
    );
  }

  if (autoBootError || !currentStep) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-amber-500" />
        <h2 className="mt-4 text-2xl font-extrabold text-ink">No Execution Trace Loaded</h2>
        <p className="mt-2 text-sm text-slate-600">
          {autoBootError || 'Submit a valid Java program in the Code Studio to watch it animate step by step.'}
        </p>
        <Link
          to="/studio"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-3 text-sm font-bold text-white"
        >
          Open Code Studio
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
      {/* Top Classroom Header Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-white px-4 py-3 shadow-soft">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-primary-600">
            {isTa ? 'அனிமேட்டட் வகுப்பறை' : 'Animated Classroom'} ·{' '}
            <span className="font-mono text-emerald-700">{analysisResult?.traceSource || 'TRACE'}</span>
          </p>
          <h1 className="truncate text-lg font-extrabold text-ink">
            {analysisResult?.questionText || draftQuestion || 'Java Execution Lesson'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/report"
            className="inline-flex items-center gap-1.5 rounded-xl border border-ink/15 bg-canvas px-3 py-2 text-xs font-bold text-ink hover:border-primary-400"
          >
            <FileBarChart2 className="h-3.5 w-3.5" /> Report
          </Link>
          <button
            type="button"
            onClick={() =>
              toggleSaveLesson({
                id: analysisResult?.questionText || Date.now(),
                title: currentLessonKey,
                code: analysisResult?.sourceCode || draftCode,
              })
            }
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              isSaved
                ? 'border-amber-400 bg-amber-50 text-amber-800'
                : 'border-ink/15 bg-white text-slate-700 hover:border-amber-400'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
            {isSaved ? 'Saved' : 'Save Lesson'}
          </button>
          <button
            type="button"
            onClick={handleCompleteLesson}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isTa ? 'பாடம் முடிந்தது' : 'Complete'}
          </button>
        </div>
      </div>

      {analysisResult?.storyNote && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-sm">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            <strong>Golden Box Story Blueprint Mode:</strong> {analysisResult.storyNote}
          </span>
        </div>
      )}

      {/* Main Split Classroom Board */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* LEFT: Interactive Java Code with Line-Level Ask Teacher */}
        <div className="flex flex-col overflow-hidden rounded-3xl border border-ink/10 bg-[#0F172A] text-slate-100 shadow-board xl:col-span-5">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <span className="font-mono text-xs font-bold text-amber-300">Main.java</span>
            <span className="text-[11px] text-slate-400">
              {isTa ? 'எந்த வரியிலும் Ask Teacher அழுத்தவும்' : 'Click any line’s Ask button for doubts'}
            </span>
          </div>

          <div className="flex-1 overflow-auto p-3 font-mono text-[13px] leading-6">
            {sourceLines.map((lineText, idx) => {
              const lineNum = idx + 1;
              const isCurrent = currentStep.line === lineNum;
              return (
                <div
                  key={lineNum}
                  className={`group flex items-center gap-2 rounded-lg px-2 py-0.5 transition ${
                    isCurrent
                      ? 'bg-amber-400/20 ring-1 ring-amber-400/70'
                      : 'hover:bg-white/5'
                  }`}
                >
                  <span
                    className={`w-6 shrink-0 select-none text-right text-xs ${
                      isCurrent ? 'font-bold text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {lineNum}
                  </span>
                  <pre className="flex-1 overflow-x-auto whitespace-pre text-slate-100">
                    {lineText || ' '}
                  </pre>
                  {lineText.trim() && (
                    <button
                      type="button"
                      onClick={() => openDoubtForLine(lineNum, lineText)}
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                        isCurrent
                          ? 'bg-amber-400 text-slate-900 opacity-100'
                          : 'bg-primary-600/80 text-white opacity-0 group-hover:opacity-100'
                      }`}
                      title={`Ask Prof. Viz about line ${lineNum}`}
                    >
                      Ask
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Step Scrubber */}
          <div className="border-t border-white/10 bg-slate-950/60 px-4 py-3">
            <div className="mb-1.5 flex items-center justify-between text-xs text-slate-300">
              <span>
                Step <strong>{currentStep.step}</strong> / {totalSteps}
              </span>
              <span className="font-mono text-amber-300">Line {currentStep.line}</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0, totalSteps - 1)}
              value={stepIndex}
              onChange={(e) => {
                setIsPlaying(false);
                setStepIndex(Number(e.target.value));
              }}
              className="w-full accent-amber-400"
              aria-label="Execution step timeline"
            />
          </div>
        </div>

        {/* RIGHT: Large Chalkboard Visualization + Single Cartoon Teacher */}
        <div className="flex flex-col gap-4 xl:col-span-7">
          <div className="chalkboard-grid rounded-3xl border-[6px] border-amber-900/55 p-5 text-white shadow-board sm:p-6">
            {/* Board Top Row: Visualization Canvas */}
            <motion.div
              key={`${stepIndex}-${replayPulse}`}
              initial={{ opacity: 0.85 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
            >
              <ExecutionVisualizer
                step={currentStep}
                showVariables={showVariables}
                language={language}
              />
            </motion.div>

            {/* Prof. Viz Explanation Row (ONE cartoon teacher beside the board) */}
            {showExplanation && (
              <div className="mt-5 grid items-center gap-4 rounded-2xl border border-white/10 bg-white/10 p-4 sm:grid-cols-[130px_1fr]">
                <div className="flex justify-center">
                  <ProfViz emotion={teacherEmotion} size={118} language={language} showBadge={true} />
                </div>
                <div className="relative rounded-2xl bg-white p-4 text-ink shadow-md">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary-600">
                      {isTa ? 'Prof. Viz விளக்கம்' : 'Prof. Viz Explains'}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                      {aiModeLabel === 'TRACE_RULE_ENGINE'
                        ? 'Trace-grounded (No LLM key)'
                        : aiModeLabel}
                    </span>
                  </div>
                  <p className="text-sm font-medium leading-relaxed text-ink">
                    {localizedExp?.explanation ||
                      `Step ${currentStep.step} (Line ${currentStep.line}): ${currentStep.expression}` +
                        (currentStep.evaluatedResult ? ` → ${currentStep.evaluatedResult}` : '')}
                  </p>
                  {localizedExp?.tip && (
                    <p className="mt-2 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
                      💡 {localizedExp.tip}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openDoubtForLine(currentStep.line, sourceLines[currentStep.line - 1])}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-primary-700"
                    >
                      <MessageCircleQuestion className="h-3.5 w-3.5" />
                      {isTa ? 'சந்தேகம் கேள்' : 'Ask Teacher About This Step'}
                    </button>
                    <button
                      type="button"
                      onClick={handleReplayStep}
                      className="inline-flex items-center gap-1 rounded-lg border border-ink/15 bg-canvas px-3 py-1.5 text-xs font-bold text-ink hover:bg-white"
                    >
                      <Repeat className="h-3.5 w-3.5" />
                      {isTa ? 'மீண்டும் காட்டு' : 'Replay Step'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Playback Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-white px-4 py-3 shadow-soft">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex(0);
                }}
                className="rounded-xl border border-ink/15 bg-canvas p-2.5 text-ink hover:border-primary-400"
                title="Restart"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((i) => Math.max(0, i - 1));
                }}
                disabled={stepIndex === 0}
                className="inline-flex items-center gap-1 rounded-xl border border-ink/15 bg-white px-3 py-2 text-xs font-bold text-ink disabled:opacity-40"
              >
                <SkipBack className="h-4 w-4" /> Prev
              </button>
              <button
                type="button"
                onClick={() => {
                  if (stepIndex >= totalSteps - 1) setStepIndex(0);
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-5 py-2 text-xs font-bold text-white shadow hover:bg-primary-700"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((i) => Math.min(totalSteps - 1, i + 1));
                }}
                disabled={stepIndex >= totalSteps - 1}
                className="inline-flex items-center gap-1 rounded-xl border border-ink/15 bg-white px-3 py-2 text-xs font-bold text-ink disabled:opacity-40"
              >
                Next <SkipForward className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1.5 font-semibold text-slate-600">
                Speed
                <select
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="rounded-lg border border-ink/15 bg-canvas px-2 py-1 font-bold text-ink"
                >
                  <option value={0.5}>0.5×</option>
                  <option value={1}>1×</option>
                  <option value={1.5}>1.5×</option>
                  <option value={2}>2×</option>
                </select>
              </label>

              <button
                type="button"
                onClick={() => setShowVariables((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-bold ${
                  showVariables ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-ink/10 text-slate-500'
                }`}
              >
                <Eye className="h-3.5 w-3.5" /> Vars
              </button>
              <button
                type="button"
                onClick={() => setShowExplanation((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-bold ${
                  showExplanation ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-ink/10 text-slate-500'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" /> Explain
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Contextual Doubt Slide-Over Drawer */}
      <AnimatePresence>
        {doubtOpen && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]">
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-ink/10 bg-primary-600 px-5 py-4 text-white">
                <div>
                  <h2 className="font-extrabold">Ask Prof. Viz</h2>
                  <p className="font-mono text-[11px] text-indigo-100">
                    Context: Step {currentStep.step} · Line {doubtLineOverride?.lineNumber ?? currentStep.line}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDoubtOpen(false)}
                  className="rounded-lg p-1 hover:bg-white/15"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Pinned exact code line & verified memory */}
              <div className="border-b border-ink/10 bg-slate-50 px-5 py-3 text-xs">
                <p className="font-bold text-slate-500">Selected Line:</p>
                <code className="mt-0.5 block rounded bg-slate-900 px-2.5 py-1.5 font-mono text-amber-300">
                  {(doubtLineOverride?.lineText ?? sourceLines[currentStep.line - 1] ?? '').trim()}
                </code>
                <p className="mt-1.5 truncate font-mono text-[11px] text-slate-600">
                  Vars: {JSON.stringify(currentStep.variables)}
                </p>
              </div>

              {/* Quick beginner doubt suggestions */}
              <div className="flex flex-wrap gap-1.5 border-b border-ink/5 px-5 py-2.5">
                {(isTa
                  ? [
                      'இந்த வரி ஏன் தேவை?',
                      'எல்லா எண்களும் negative ஆனால் என்ன ஆகும்?',
                    ]
                  : [
                      'Why is this line needed?',
                      'Why are we assigning arr[i] to max?',
                      'What if all numbers are negative?',
                    ]
                ).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setDoubtInput(prompt)}
                    className="rounded-full border border-primary-200 bg-primary-50 px-2.5 py-1 text-[11px] font-semibold text-primary-700 hover:bg-primary-100"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                {doubtMessages.length === 0 && (
                  <p className="text-center text-xs text-slate-400">
                    {isTa
                      ? 'உங்கள் கேள்வியை கீழே தட்டச்சு செய்யுங்கள். Prof. Viz இந்த step-இன் உண்மையான மதிப்புகளுடன் பதில் தருவார்!'
                      : 'Ask any doubt about this exact line. Prof. Viz answers using the verified variable values right now!'}
                  </p>
                )}
                {doubtMessages.map((msg, i) => (
                  <div
                    key={i}
                    className={msg.role === 'student' ? 'flex justify-end' : 'flex justify-start'}
                  >
                    {msg.role === 'student' ? (
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary-600 px-3.5 py-2.5 text-sm text-white">
                        {msg.text}
                      </div>
                    ) : msg.role === 'error' ? (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                        {msg.text}
                      </div>
                    ) : (
                      <div className="max-w-[95%] space-y-2 rounded-2xl rounded-tl-sm border border-ink/10 bg-canvas p-4 text-xs text-ink">
                        <p className="text-sm font-semibold leading-relaxed">{msg.data.answer}</p>
                        {msg.data.whyNeeded && (
                          <p className="text-slate-700">
                            <strong>Why it’s needed:</strong> {msg.data.whyNeeded}
                          </p>
                        )}
                        {msg.data.currentValues && (
                          <p className="rounded-lg bg-white px-2.5 py-1.5 font-mono text-[11px] text-primary-800">
                            {msg.data.currentValues}
                          </p>
                        )}
                        {msg.data.simpleExample && (
                          <p className="text-slate-700">
                            <strong>Simple example:</strong> {msg.data.simpleExample}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[10px] font-bold text-slate-400">
                            Source: {msg.data.aiSource}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              handleReplayStep();
                              setDoubtOpen(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-900"
                          >
                            <Repeat className="h-3 w-3" /> Replay Step
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleAskDoubt} className="flex gap-2 border-t border-ink/10 p-4">
                <input
                  type="text"
                  value={doubtInput}
                  onChange={(e) => setDoubtInput(e.target.value)}
                  placeholder={isTa ? 'உங்கள் சந்தேகத்தை கேளுங்கள்...' : 'Ask about this line...'}
                  className="flex-1 rounded-xl border border-ink/15 bg-canvas/50 px-3.5 py-2.5 text-sm outline-none focus:border-primary-500 focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={doubtLoading || !doubtInput.trim()}
                  className="inline-flex items-center justify-center rounded-xl bg-primary-600 px-4 py-2.5 text-white hover:bg-primary-700 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
