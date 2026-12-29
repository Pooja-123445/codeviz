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
  Volume2,
  VolumeX,
  Table2,
  ListOrdered,
  Award,
  Printer,
  BookOpen,
  Cpu,
  Compass,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../context/AppContext';
import {
  askTeacherDoubt,
  executeJavaSubmission,
  requestTeacherExplanations,
} from '../services/api';
import { isSpeechSupported, playChalkSound, speakText, stopSpeaking } from '../utils/speech';
import ProfViz from '../classroom/ProfViz';
import LiveDryRunCorner from '../classroom/LiveDryRunCorner';
import ExecutionVisualizer from '../visualizations/ExecutionVisualizer';
import VirtualBoardModal from '../classroom/VirtualBoardModal';
import LessonQuizModal from '../classroom/LessonQuizModal';

export default function ClassroomPage() {
  const {
    user,
    analysisResult,
    setAnalysisResult,
    explanations,
    setExplanations,
    draftCode,
    draftQuestion,
    language,
    toggleLanguage,
    savedLessons,
    toggleSaveLesson,
    history,
    markLessonCompleted,
    health,
    gamification,
    awardXp,
  } = useApp();

  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showVariables, setShowVariables] = useState(true);
  const [showExplanation, setShowExplanation] = useState(true);
  const [replayPulse, setReplayPulse] = useState(0);
  const [autoBootError, setAutoBootError] = useState('');
  const [boardOpen, setBoardOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [lessonEnded, setLessonEnded] = useState(false);
  const [booting, setBooting] = useState(false);
  const autoStartedRef = useRef(false);

  // Voice & Interactive Tabs state
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [bottomTab, setBottomTab] = useState('scroll'); // 'scroll' | 'dryrun'
  const [scrollSyncEnabled, setScrollSyncEnabled] = useState(true);
  const [selectedLineNote, setSelectedLineNote] = useState(null);
  const [certOpen, setCertOpen] = useState(false);

  // Contextual Doubt Assistant state
  const [doubtOpen, setDoubtOpen] = useState(false);
  const [doubtInput, setDoubtInput] = useState('');
  const [doubtLineOverride, setDoubtLineOverride] = useState(null);
  const [doubtLoading, setDoubtLoading] = useState(false);
  const [doubtMessages, setDoubtMessages] = useState([]);
  const [teacherEmotionOverride, setTeacherEmotionOverride] = useState(null);

  const bootTriedRef = useRef(false);
  const scrollContainerRef = useRef(null);
  const stepCardRefs = useRef([]);
  const ignoreObserverRef = useRef(false);
  const userScrolledAtRef = useRef(0);
  const stepIndexRef = useRef(0);
  const isTa = language === 'ta';

  useEffect(() => {
    stepIndexRef.current = stepIndex;
  }, [stepIndex]);

  // Auto-run current draft code if student navigates straight to /classroom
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
            'Could not reach Execution Service. Please check that the execution server is online.'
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

  // Auto-start teaching the COMPLETE A-to-Z story when entering the classroom!
  useEffect(() => {
    if (totalSteps > 0 && !autoStartedRef.current) {
      autoStartedRef.current = true;
      setStepIndex(0);
      setLessonEnded(false);
      setIsPlaying(true);
    }
  }, [totalSteps]);

  useEffect(() => {
    if (boardOpen) return;
    setTeacherEmotionOverride(null);
    setSelectedLineNote(null);
    if (voiceEnabled || bottomTab === 'chalk') playChalkSound();
  }, [stepIndex, voiceEnabled, bottomTab, boardOpen]);

  // Stop speech on unmount
  useEffect(() => () => stopSpeaking(), []);

  const activeExplanationObj = explanations.find((e) => e.step === currentStep?.step);
  const localizedExp = activeExplanationObj
    ? activeExplanationObj[language] || activeExplanationObj.en
    : null;

  const spokenText =
    localizedExp?.explanation ||
    (currentStep
      ? `Step ${currentStep.step} on line ${currentStep.line}: ${currentStep.expression}`
      : '');

  // Speech-driven step advancement for main Classroom view:
  // NEVER cuts off a sentence halfway — waits for utter.onend + 650ms pause when Voice is ON,
  // or a comfortable sentence-length reading duration when Voice is OFF.
  useEffect(() => {
    if (boardOpen || quizOpen || totalSteps === 0) return;

    let cancelled = false;
    let pauseTimer = null;

    const advanceToNext = () => {
      if (cancelled || !isPlaying) return;
      pauseTimer = setTimeout(() => {
        if (cancelled) return;
        setStepIndex((prev) => {
          if (prev >= totalSteps - 1) {
            setIsPlaying(false);
            setLessonEnded(true);
            return prev;
          }
          return prev + 1;
        });
      }, 650);
    };

    if (voiceEnabled && spokenText && isSpeechSupported()) {
      let advanced = false;
      const safetyMs = Math.round((spokenText.length * 140 + 4000) / speed);
      const safeAdvance = () => {
        if (advanced || cancelled) return;
        advanced = true;
        setIsSpeaking(false);
        advanceToNext();
      };
      const safetyTimer = setTimeout(safeAdvance, safetyMs);
      speakText(spokenText, language, {
        rate: Math.min(1.2, Math.max(0.82, speed)),
        onStart: () => {
          if (!cancelled) setIsSpeaking(true);
        },
        onEnd: () => {
          clearTimeout(safetyTimer);
          safeAdvance();
        },
      });
      return () => {
        cancelled = true;
        clearTimeout(safetyTimer);
        if (pauseTimer) clearTimeout(pauseTimer);
      };
    }

    if (isPlaying) {
      const readingMs = Math.max(2200, Math.round((spokenText.length * 42 + 1600) / speed));
      pauseTimer = setTimeout(() => {
        if (cancelled) return;
        setStepIndex((prev) => {
          if (prev >= totalSteps - 1) {
            setIsPlaying(false);
            setLessonEnded(true);
            return prev;
          }
          return prev + 1;
        });
      }, readingMs);
    }

    return () => {
      cancelled = true;
      if (pauseTimer) clearTimeout(pauseTimer);
    };
  }, [boardOpen, quizOpen, isPlaying, voiceEnabled, stepIndex, language, spokenText, speed, totalSteps]);

  // Scroll-to-Explain IntersectionObserver inside the Step Story Timeline.
  // ONLY reacts right after a real user scroll inside the timeline — never snaps Next/Play back to Step 1!
  useEffect(() => {
    if (
      boardOpen ||
      quizOpen ||
      doubtOpen ||
      bottomTab !== 'scroll' ||
      !scrollSyncEnabled ||
      isPlaying ||
      totalSteps === 0
    ) {
      return;
    }
    const root = scrollContainerRef.current;
    if (!root) return;

    const handleUserScroll = () => {
      userScrolledAtRef.current = Date.now();
    };
    root.addEventListener('scroll', handleUserScroll, { passive: true });
    root.addEventListener('wheel', handleUserScroll, { passive: true });
    root.addEventListener('touchmove', handleUserScroll, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        if (ignoreObserverRef.current) return;
        // Ignore initial/non-scroll observer callbacks so buttons like Next/Prev/Play never get overwritten
        if (Date.now() - userScrolledAtRef.current > 600) return;
        let best = null;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!best || entry.intersectionRatio > best.intersectionRatio) {
              best = entry;
            }
          }
        }
        if (best) {
          const idx = Number(best.target.getAttribute('data-step-idx'));
          if (!Number.isNaN(idx) && idx !== stepIndexRef.current) {
            setStepIndex(idx);
          }
        }
      },
      { root, threshold: [0.55, 0.8] }
    );

    stepCardRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => {
      observer.disconnect();
      root.removeEventListener('scroll', handleUserScroll);
      root.removeEventListener('wheel', handleUserScroll);
      root.removeEventListener('touchmove', handleUserScroll);
    };
  }, [boardOpen, quizOpen, doubtOpen, bottomTab, scrollSyncEnabled, isPlaying, totalSteps]);

  const teacherEmotion =
    teacherEmotionOverride || localizedExp?.emotion || currentStep?.teacherEmotion || 'explaining';

  const currentLessonKey = analysisResult?.questionText || draftQuestion || 'Java Lesson';
  const isSaved = savedLessons.some((l) => l.title === currentLessonKey);
  const aiModeLabel = health.ai?.activeMode || 'TRACE_RULE_ENGINE';

  function jumpToStep(idx) {
    setIsPlaying(false);
    setStepIndex(idx);
    const el = stepCardRefs.current[idx];
    if (el && bottomTab === 'scroll') {
      ignoreObserverRef.current = true;
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      setTimeout(() => {
        ignoreObserverRef.current = false;
      }, 450);
    }
  }

  function reTeachFromLine(lineNum) {
    const idx = steps.findIndex((s) => s.line === Number(lineNum));
    const startIdx = idx >= 0 ? idx : 0;
    setStepIndex(startIdx);
    setLessonEnded(false);
    setIsPlaying(true);
    const el = stepCardRefs.current[startIdx];
    if (el && bottomTab === 'scroll') {
      ignoreObserverRef.current = true;
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      setTimeout(() => {
        ignoreObserverRef.current = false;
      }, 450);
    }
  }

  function handleClickCodeLine(lineNum, lineText) {
    const matchingIndices = steps
      .map((s, idx) => (s.line === lineNum ? idx : -1))
      .filter((idx) => idx !== -1);

    if (matchingIndices.length > 0) {
      // Real classroom continuity: re-start teaching the story from this line to the end!
      setStepIndex(matchingIndices[0]);
      setLessonEnded(false);
      setIsPlaying(true);
    } else {
      setSelectedLineNote({
        line: lineNum,
        text: lineText.trim(),
        note: isTa
          ? `வரி ${lineNum} (\`${lineText.trim()}\`) ஒரு அமைப்பு வரி (declaration/brace). இந்த வரியைப் பற்றி Prof. Viz-இடம் Ask அழுத்தி கேட்கலாம்!`
          : `Line ${lineNum} (\`${lineText.trim()}\`) is a structural/declaration line. Click "Ask" on this line if you want Prof. Viz to explain its role!`,
      });
    }
  }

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
      awardXp(10, 'curious-mind');
      if (resp.suggestedEmotion) setTeacherEmotionOverride(resp.suggestedEmotion);
      if (voiceEnabled && resp.answer) {
        speakText(resp.answer, language, {
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    } catch (err) {
      setDoubtMessages((prev) => [
        ...prev,
        { role: 'error', text: `Could not reach AI Teacher service. ${err.message}` },
      ]);
      setTeacherEmotionOverride('confused');
    } finally {
      setDoubtLoading(false);
    }
  }

  function handleSpeakNow() {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    speakText(spokenText, language, {
      rate: Math.min(1.25, Math.max(0.85, speed)),
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  }

  function handleReplayStep() {
    setReplayPulse((p) => p + 1);
    if (voiceEnabled) handleSpeakNow();
  }

  function handleCompleteLesson() {
    if (history[0]) markLessonCompleted(history[0].id);
    awardXp(50, 'story-master');
    setTeacherEmotionOverride('celebrating');
    setCertOpen(true);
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
          {autoBootError || 'Submit or upload a valid Java program in the Code Studio to watch it animate step by step.'}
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
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600">
              {isTa ? 'அனிமேட்டட் வகுப்பறை' : 'Animated Classroom'}
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
              {analysisResult?.traceSource || 'TRACE'}
            </span>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
              ⚡ {gamification.xp} XP · 🔥 {gamification.streakDays}d streak
            </span>
          </div>
          <h1 className="truncate text-lg font-extrabold text-ink">
            {analysisResult?.questionText || draftQuestion || 'Java Execution Lesson'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSpeechSupported() && (
            <button
              type="button"
              onClick={() => {
                if (voiceEnabled) {
                  stopSpeaking();
                  setIsSpeaking(false);
                }
                setVoiceEnabled((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                voiceEnabled
                  ? 'border-indigo-400 bg-indigo-50 text-indigo-800'
                  : 'border-ink/15 bg-white text-slate-700 hover:border-indigo-400'
              }`}
              title="Toggle Prof. Viz Voice (English / Tamil)"
            >
              {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {voiceEnabled ? (isTa ? 'குரல் ON' : 'Voice ON') : isTa ? 'குரல் OFF' : 'Voice OFF'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              stopSpeaking();
              setBoardOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-400/20 px-3 py-2 text-xs font-extrabold text-amber-900 hover:bg-amber-400/35"
            title="Launch Prof. Viz Virtual Chalkboard Theatre"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-700" />
            {isTa ? 'மெய்நிகர் பலகை' : 'Virtual Board'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              stopSpeaking();
              setQuizOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-extrabold text-indigo-800 hover:bg-indigo-100"
            title="Take the 5-question comprehension quiz"
          >
            <Award className="h-3.5 w-3.5" />
            {isTa ? '5-கேள்வி தேர்வு' : '5-Q Quiz'}
          </button>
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
            {isSaved ? 'Saved' : 'Save'}
          </button>
          <button
            type="button"
            onClick={handleCompleteLesson}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Award className="h-3.5 w-3.5" />
            {isTa ? 'முடி & சான்றிதழ்' : 'Complete (+50 XP)'}
          </button>
        </div>
      </div>

      {analysisResult?.detectedProgram && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/80 px-4 py-2.5 text-xs text-indigo-950 shadow-sm">
          <span>
            <strong>{isTa ? 'கண்டறியப்பட்ட நிரல்:' : 'Auto-Detected Program:'}</strong>{' '}
            {isTa
              ? analysisResult.detectedProgram.detectedTitleTa
              : analysisResult.detectedProgram.detectedTitle}{' '}
            <span className="ml-1 rounded-full bg-indigo-200/70 px-2 py-0.5 text-[10px] font-bold text-indigo-900">
              {analysisResult.detectedProgram.detectedTopic}
            </span>
          </span>
          <span className="text-[11px] font-semibold text-indigo-800">
            💡 {analysisResult.detectedProgram.gentleTip}
          </span>
        </div>
      )}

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
        {/* LEFT: Interactive Java Code + Continuous Live Dry Run Corner */}
        <div className="flex flex-col gap-4 xl:col-span-5">
          <div className="flex flex-col overflow-hidden rounded-3xl border border-ink/10 bg-[#0F172A] text-slate-100 shadow-board">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <span className="font-mono text-xs font-bold text-amber-300">Main.java</span>
              <span className="text-[11px] text-slate-300">
                {isTa ? 'எந்த வரியையும் கிளிக் செய்யுங்கள்' : 'Click any line to inspect & visualize'}
              </span>
            </div>

            <div className="max-h-[380px] flex-1 overflow-auto p-3 font-mono text-[13px] leading-6">
              {sourceLines.map((lineText, idx) => {
                const lineNum = idx + 1;
                const isCurrent = currentStep.line === lineNum;
                const hasSteps = steps.some((s) => s.line === lineNum);
                return (
                  <div
                    key={lineNum}
                    onClick={() => lineText.trim() && handleClickCodeLine(lineNum, lineText)}
                    className={`group flex cursor-pointer items-center gap-2 rounded-lg px-2 py-0.5 transition ${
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
                        onClick={(e) => {
                          e.stopPropagation();
                          openDoubtForLine(lineNum, lineText);
                        }}
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                          isCurrent
                            ? 'bg-amber-400 text-slate-900 opacity-100'
                            : hasSteps
                            ? 'bg-primary-600/80 text-white opacity-0 group-hover:opacity-100'
                            : 'bg-slate-700 text-slate-200 opacity-0 group-hover:opacity-100'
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

            {selectedLineNote && (
              <div className="border-t border-amber-400/30 bg-amber-500/15 px-4 py-2 text-xs text-amber-100">
                {selectedLineNote.note}
              </div>
            )}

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
                onChange={(e) => jumpToStep(Number(e.target.value))}
                className="w-full accent-amber-400"
                aria-label="Execution step timeline"
              />
            </div>
          </div>

          <LiveDryRunCorner
            steps={steps}
            stepIndex={stepIndex}
            onSelectStep={(idx) => jumpToStep(idx)}
            language={language}
            maxHeightClass="max-h-[240px]"
          />
        </div>

        {/* RIGHT: Golden Box Visualization + Speaking Prof. Viz + Theory/Practical */}
        <div className="flex flex-col gap-4 xl:col-span-7">
          <div className="chalkboard-grid rounded-3xl border-[6px] border-amber-900/55 p-5 text-white shadow-board sm:p-6">
            <motion.div
              key={`${stepIndex}-${replayPulse}`}
              initial={{ opacity: 0.88 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
            >
              <ExecutionVisualizer
                step={currentStep}
                showVariables={showVariables}
                language={language}
              />
            </motion.div>

            {/* Prof. Viz Explanation Row (ONE speaking cartoon teacher) */}
            {showExplanation && (
              <div className="mt-5 grid items-start gap-4 rounded-2xl border border-white/10 bg-white/10 p-4 sm:grid-cols-[135px_1fr]">
                <div className="flex flex-col items-center">
                  <ProfViz
                    emotion={teacherEmotion}
                    size={118}
                    language={language}
                    showBadge={true}
                    isSpeaking={isSpeaking}
                  />
                  {isSpeechSupported() && (
                    <button
                      type="button"
                      onClick={handleSpeakNow}
                      className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-extrabold text-amber-950 shadow hover:bg-amber-300"
                    >
                      <Volume2 className="h-3 w-3" />
                      {isSpeaking ? (isTa ? 'நிறுத்து' : 'Stop') : isTa ? 'பேசு' : 'Speak'}
                    </button>
                  )}
                </div>

                <div className="rounded-2xl bg-white p-4 text-ink shadow-md">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary-600">
                      {isTa ? 'Prof. Viz விளக்கம்' : 'Prof. Viz Explains'}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                      {aiModeLabel === 'TRACE_RULE_ENGINE' ? 'Trace-grounded' : aiModeLabel}
                    </span>
                  </div>

                  <p className="text-sm font-semibold leading-relaxed text-ink">{spokenText}</p>

                  {/* Theory + Practical + Why It Matters Grid */}
                  {localizedExp && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-2.5 text-[11px]">
                        <p className="inline-flex items-center gap-1 font-extrabold text-indigo-800">
                          <BookOpen className="h-3 w-3" /> {isTa ? 'கோட்பாடு (Theory)' : 'Theory'}
                        </p>
                        <p className="mt-1 text-slate-700">{localizedExp.theory}</p>
                      </div>
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-2.5 text-[11px]">
                        <p className="inline-flex items-center gap-1 font-extrabold text-emerald-800">
                          <Cpu className="h-3 w-3" /> {isTa ? 'நடைமுறை (Practical)' : 'Practical'}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-slate-700">{localizedExp.practical}</p>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-[11px]">
                        <p className="inline-flex items-center gap-1 font-extrabold text-amber-900">
                          <Compass className="h-3 w-3" /> {isTa ? 'பயன் (Use)' : 'Why This Matters'}
                        </p>
                        <p className="mt-1 text-slate-700">{localizedExp.purpose}</p>
                      </div>
                    </div>
                  )}

                  {/* What Happens Next? Live Preview */}
                  {steps[stepIndex + 1] && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-primary-300 bg-primary-50/50 px-3 py-2 text-[11px]">
                      <span className="font-bold text-primary-800">
                        ⏭ {isTa ? 'அடுத்து என்ன நடக்கும்?' : 'What Happens Next?'}:{' '}
                        <code className="font-mono font-semibold text-ink">
                          Line {steps[stepIndex + 1].line}: {steps[stepIndex + 1].expression}
                        </code>
                      </span>
                      <button
                        type="button"
                        onClick={() => jumpToStep(stepIndex + 1)}
                        className="font-extrabold text-primary-700 hover:underline"
                      >
                        {isTa ? 'செல் →' : 'Jump →'}
                      </button>
                    </div>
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
                onClick={() => jumpToStep(0)}
                className="rounded-xl border border-ink/15 bg-canvas p-2.5 text-ink hover:border-primary-400"
                title="Restart"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => jumpToStep(Math.max(0, stepIndex - 1))}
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
                onClick={() => jumpToStep(Math.min(totalSteps - 1, stepIndex + 1))}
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

      {/* End-of-Lesson Real Classroom Check-In: "Did you understand? Any doubts?" */}
      {lessonEnded && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5 rounded-3xl border-2 border-emerald-400 bg-gradient-to-r from-emerald-50 via-white to-amber-50 p-6 shadow-soft"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <ProfViz emotion="happy" size={88} language={language} showBadge={false} />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  {isTa ? 'பாடம் முடிந்தது!' : 'Lesson Complete! (A → Z Explained)'}
                </p>
                <h2 className="mt-0.5 text-xl font-extrabold text-ink">
                  {isTa
                    ? 'புரிந்ததா? ஏதேனும் வரியில் சந்தேகம் உள்ளதா?'
                    : 'Did you understand the full story? Do you have any doubts?'}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  {isTa
                    ? 'எந்த வரியிலாவது சந்தேகம் இருந்தால் தேர்ந்தெடுக்கவும் — அந்த வரியிலிருந்து கடைசி வரை மீண்டும் கதையாக விளக்குகிறேன்!'
                    : 'Pick any line below to re-teach continuously from that line to the end, or take the 5-question quiz!'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setQuizOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-primary-700"
              >
                <Award className="h-4 w-4" />
                {isTa ? '5-கேள்வி தேர்வு எழுது' : 'Take 5-Question Quiz'}
              </button>
              <button
                type="button"
                onClick={() => openDoubtForLine(currentStep.line, sourceLines[currentStep.line - 1])}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
              >
                <MessageCircleQuestion className="h-4 w-4" />
                {isTa ? 'சந்தேகம் கேள்' : 'Ask a Doubt'}
              </button>
              <button
                type="button"
                onClick={() => reTeachFromLine(steps[0]?.line || 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-xs font-bold text-ink hover:bg-canvas"
              >
                <RotateCcw className="h-4 w-4" />
                {isTa ? 'முதலிருந்து மீண்டும்' : 'Replay A → Z'}
              </button>
            </div>
          </div>

          {/* Click any line to re-teach from that line to the end */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-emerald-200/70 pt-3">
            <span className="text-xs font-extrabold text-slate-700">
              {isTa ? 'இந்த வரியிலிருந்து மீண்டும் விளக்கு:' : 'Have a doubt on a line? Re-teach from:'}
            </span>
            {Array.from(new Set(steps.map((s) => s.line))).map((ln) => (
              <button
                key={ln}
                type="button"
                onClick={() => reTeachFromLine(ln)}
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-mono text-xs font-bold text-amber-900 shadow-sm hover:bg-amber-100"
              >
                Line {ln} → End
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {/* BOTTOM SECTION: Scroll-to-Explain Timeline & Interactive Dry Run Table */}
      <div className="mt-6 rounded-3xl border border-ink/10 bg-white p-5 shadow-soft">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 pb-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setBottomTab('scroll')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                bottomTab === 'scroll'
                  ? 'bg-primary-600 text-white shadow'
                  : 'bg-canvas text-slate-600 hover:text-ink'
              }`}
            >
              <ListOrdered className="h-4 w-4" />
              {isTa ? 'Scroll-to-Explain கதை வரிசை' : 'Scroll-to-Explain Step Story'}
            </button>
            <button
              type="button"
              onClick={() => setBottomTab('dryrun')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                bottomTab === 'dryrun'
                  ? 'bg-primary-600 text-white shadow'
                  : 'bg-canvas text-slate-600 hover:text-ink'
              }`}
            >
              <Table2 className="h-4 w-4" />
              {isTa ? 'Dry Run அட்டவணை' : 'Live Dry Run Table'}
            </button>
            <button
              type="button"
              onClick={() => {
                setBottomTab('chalk');
                playChalkSound();
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                bottomTab === 'chalk'
                  ? 'bg-emerald-700 text-white shadow'
                  : 'bg-canvas text-slate-600 hover:text-ink'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              {isTa ? 'கரும்பலகை (Chalkboard)' : 'Chalkboard Dry Run'}
            </button>
          </div>

          {bottomTab === 'scroll' && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={scrollSyncEnabled}
                onChange={(e) => setScrollSyncEnabled(e.target.checked)}
                className="accent-primary-600"
              />
              {isTa ? 'Scroll செய்யும்போது தானாக காட்டு' : 'Auto-sync Golden Box as you scroll'}
            </label>
          )}
        </div>

        {bottomTab === 'chalk' ? (
          <div className="chalkboard-grid max-h-[360px] overflow-y-auto rounded-2xl border-[5px] border-amber-900/60 p-5 font-mono text-xs text-amber-50 shadow-inner">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2">
              <p className="text-sm font-bold text-yellow-200">
                ✏️ Prof. Viz Chalkboard — Step-by-Step Dry Run (Lines Written So Far: {stepIndex + 1}/{totalSteps})
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  stopSpeaking();
                  setBoardOpen(true);
                }}
                className="rounded-xl bg-amber-400 px-3 py-1.5 font-sans text-xs font-extrabold text-amber-950 shadow hover:bg-amber-300"
              >
                ▶ {isTa ? 'முழு மெய்நிகர் பலகையைத் திற' : 'Open Full Virtual Board + Speak'}
              </button>
            </div>
            <div className="space-y-2">
              {steps.slice(0, stepIndex + 1).map((st, idx) => (
                <motion.div
                  key={st.step}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => jumpToStep(idx)}
                  className={`cursor-pointer rounded-lg px-3 py-2 ${
                    idx === stepIndex
                      ? 'bg-white/15 text-yellow-200 ring-1 ring-yellow-300/60'
                      : 'text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <span className="mr-2 font-bold text-emerald-300">[{st.step}] L{st.line}:</span>
                  <span>{st.expression}</span>
                  {st.evaluatedResult && (
                    <span className="ml-2 text-amber-300">⇒ {st.evaluatedResult}</span>
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        ) : bottomTab === 'scroll' ? (
          <div
            ref={scrollContainerRef}
            className="max-h-[340px] space-y-3 overflow-y-auto pr-2"
          >
            {steps.map((st, idx) => {
              const expObj = explanations.find((e) => e.step === st.step);
              const loc = expObj ? expObj[language] || expObj.en : null;
              const isActive = idx === stepIndex;
              return (
                <div
                  key={st.step}
                  ref={(el) => {
                    stepCardRefs.current[idx] = el;
                  }}
                  data-step-idx={idx}
                  onClick={() => jumpToStep(idx)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    isActive
                      ? 'border-amber-400 bg-amber-50/70 shadow-sm ring-1 ring-amber-300'
                      : 'border-ink/10 bg-canvas/40 hover:border-primary-300 hover:bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-extrabold ${
                          isActive ? 'bg-amber-400 text-amber-950' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        Step {st.step} · Line {st.line}
                      </span>
                      <code className="font-mono text-xs font-bold text-ink">{st.expression}</code>
                    </div>
                    {st.evaluatedResult && (
                      <span className="rounded-lg bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-primary-700 border border-ink/10">
                        {st.evaluatedResult}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-medium leading-relaxed text-slate-700">
                    {loc?.explanation || `${st.event}: ${st.expression}`}
                  </p>
                  {loc?.purpose && (
                    <p className="mt-1 text-[11px] font-semibold text-amber-900">
                      🎯 {loc.purpose}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="max-h-[360px] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-canvas text-[11px] font-extrabold uppercase text-slate-600">
                <tr>
                  <th className="border-b border-ink/10 px-3 py-2.5">Step</th>
                  <th className="border-b border-ink/10 px-3 py-2.5">Line</th>
                  <th className="border-b border-ink/10 px-3 py-2.5">Statement / Event</th>
                  <th className="border-b border-ink/10 px-3 py-2.5">Memory Variables</th>
                  <th className="border-b border-ink/10 px-3 py-2.5">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/5">
                {steps.map((st, idx) => {
                  const isActive = idx === stepIndex;
                  return (
                    <tr
                      key={st.step}
                      onClick={() => jumpToStep(idx)}
                      className={`cursor-pointer transition ${
                        isActive ? 'bg-amber-100/70 font-semibold' : 'hover:bg-canvas/70'
                      }`}
                    >
                      <td className="px-3 py-2 font-mono font-bold text-primary-700">#{st.step}</td>
                      <td className="px-3 py-2 font-mono text-slate-600">L{st.line}</td>
                      <td className="px-3 py-2 font-mono text-ink">{st.expression}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-700">
                        {Object.entries(st.variables || {})
                          .map(([k, v]) => `${k}=${Array.isArray(v) ? `[${v.join(',')}]` : v}`)
                          .join(', ') || '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-emerald-700">
                        {st.evaluatedResult || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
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

              <div className="border-b border-ink/10 bg-slate-50 px-5 py-3 text-xs">
                <p className="font-bold text-slate-500">Selected Line:</p>
                <code className="mt-0.5 block rounded bg-slate-900 px-2.5 py-1.5 font-mono text-amber-300">
                  {(doubtLineOverride?.lineText ?? sourceLines[currentStep.line - 1] ?? '').trim()}
                </code>
                <p className="mt-1.5 truncate font-mono text-[11px] text-slate-600">
                  Vars: {JSON.stringify(currentStep.variables)}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 border-b border-ink/5 px-5 py-2.5">
                {(isTa
                  ? ['இந்த வரி ஏன் தேவை?', 'எல்லா எண்களும் negative ஆனால் என்ன ஆகும்?']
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
                      <div className="max-w-[95%] space-y-2 rounded-2xl rounded-tl-sm border border-amber-300/70 bg-gradient-to-br from-amber-50 to-white p-4 text-xs text-ink shadow-sm">
                        {/* Animated Golden Box Visual Snapshot inside Doubt Reply */}
                        {currentStep?.variables && Object.keys(currentStep.variables).length > 0 && (
                          <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-900 p-2.5">
                            {Object.entries(currentStep.variables).map(([k, v]) => (
                              <motion.div
                                key={k}
                                initial={{ scale: 0.85, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                className="rounded-lg border border-amber-400/70 bg-amber-400/20 px-2 py-1 font-mono text-[10px] font-bold text-amber-100"
                              >
                                <span className="text-amber-300">{k}</span> ={' '}
                                {Array.isArray(v) ? `[${v.join(',')}]` : String(v)}
                              </motion.div>
                            ))}
                          </div>
                        )}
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

      {/* Printable Achievement Certificate Modal */}
      <AnimatePresence>
        {certOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-xl rounded-3xl border-4 border-amber-400 bg-gradient-to-br from-amber-50 via-white to-indigo-50 p-8 text-center shadow-2xl"
            >
              <div className="flex justify-end print:hidden">
                <button
                  type="button"
                  onClick={() => setCertOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:text-ink"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ProfViz emotion="celebrating" size={105} language={language} showBadge={false} />
              <p className="mt-2 text-xs font-extrabold uppercase tracking-[0.2em] text-amber-700">
                CodeViz Certificate of Achievement
              </p>
              <h2 className="mt-2 text-3xl font-extrabold text-ink">
                {user?.fullName || 'CodeViz Explorer'}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Successfully completed the visual execution &amp; dry-run lesson for:
              </p>
              <p className="mt-2 rounded-xl bg-amber-100/80 px-4 py-2 font-bold text-amber-950">
                {currentLessonKey}
              </p>
              <div className="mt-4 flex items-center justify-center gap-4 text-xs font-bold text-slate-600">
                <span>⚡ {gamification.xp} Total XP</span>
                <span>•</span>
                <span>📅 {new Date().toLocaleDateString()}</span>
              </div>
              <div className="mt-6 flex justify-center gap-3 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-5 py-2.5 text-xs font-bold text-white shadow hover:bg-primary-700"
                >
                  <Printer className="h-4 w-4" /> Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setCertOpen(false)}
                  className="rounded-xl border border-ink/15 bg-white px-5 py-2.5 text-xs font-bold text-ink"
                >
                  Continue Learning
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Full-Screen Virtual Chalkboard Theatre + Predict-Before-Run Mode */}
      <VirtualBoardModal
        open={boardOpen}
        onClose={() => setBoardOpen(false)}
        steps={steps}
        explanations={explanations}
        sourceCode={analysisResult?.sourceCode || draftCode}
        stepIndex={stepIndex}
        setStepIndex={setStepIndex}
        language={language}
        onToggleLanguage={toggleLanguage}
        onAwardXp={(xp) => awardXp(xp)}
        onOpenQuiz={() => setQuizOpen(true)}
        onAskDoubt={(ln) => openDoubtForLine(ln, sourceLines[ln - 1])}
      />

      {/* 5-Question End-of-Lesson Concept Quiz */}
      <LessonQuizModal
        open={quizOpen}
        onClose={() => setQuizOpen(false)}
        steps={steps}
        analysisResult={analysisResult}
        language={language}
        onAwardXp={(xp) => awardXp(xp)}
        onReviewLine={(ln) => reTeachFromLine(ln)}
      />
    </div>
  );
}
