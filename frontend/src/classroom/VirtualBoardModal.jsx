import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  Sparkles,
  CheckCircle2,
  XCircle,
  Brain,
  Award,
  MessageCircleQuestion,
} from 'lucide-react';
import ProfViz from './ProfViz';
import LiveDryRunCorner from './LiveDryRunCorner';
import ExecutionVisualizer from '../visualizations/ExecutionVisualizer';
import { isSpeechSupported, playChalkSound, speakText, stopSpeaking } from '../utils/speech';

/**
 * VirtualBoardModal — Full-screen Real Classroom Theatre!
 * - Auto-starts teaching the ENTIRE program from Step 1 → Final Step (A → Z).
 * - Shows side-by-side clickable Java source code (click any line to re-teach from there → end).
 * - Writes every step in animated chalk with chalk tap audio & speaks aloud in EN / Tamil.
 * - Renders the full Golden Box Visual Stage (arrays, pointers, decision gates, memory chests).
 * - Finishes with a real classroom "Lesson Complete! Any Doubts?" check-in + 5-Question Quiz.
 */
export default function VirtualBoardModal({
  open,
  onClose,
  steps = [],
  explanations = [],
  sourceCode = '',
  stepIndex,
  setStepIndex,
  language,
  onToggleLanguage,
  onAwardXp,
  onOpenQuiz,
  onAskDoubt,
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [typedText, setTypedText] = useState('');
  const [quizMode, setQuizMode] = useState(false);
  const [quizGuess, setQuizGuess] = useState(null);
  const [quizRevealed, setQuizRevealed] = useState(false);
  const [boardEnded, setBoardEnded] = useState(false);
  const codeLineRefs = useRef({});

  const isTa = language === 'ta';
  const totalSteps = steps.length;
  const currentStep = steps[Math.min(stepIndex, Math.max(0, totalSteps - 1))] || null;
  const sourceLines = useMemo(() => (sourceCode || '').split('\n'), [sourceCode]);

  // Smoothly scroll the active Java line into view inside the Virtual Board code panel
  useEffect(() => {
    if (!open || !currentStep) return;
    const el = codeLineRefs.current[currentStep.line];
    if (el && el.scrollIntoView) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [open, currentStep]);

  const activeExpObj = explanations.find((e) => e.step === currentStep?.step);
  const locExp = activeExpObj ? activeExpObj[language] || activeExpObj.en : null;

  const chalkLineFull = currentStep
    ? `[Step ${currentStep.step}] Line ${currentStep.line}:  ${currentStep.expression}` +
      (currentStep.evaluatedResult ? `   ⇒   ${currentStep.evaluatedResult}` : '')
    : '';

  const spokenLine =
    locExp?.explanation ||
    (currentStep
      ? `Step ${currentStep.step}, line ${currentStep.line}. ${currentStep.expression}.`
      : '');

  // Auto-start teaching A → Z immediately whenever the Virtual Board opens!
  useEffect(() => {
    if (open && totalSteps > 0) {
      setBoardEnded(false);
      if (stepIndex >= totalSteps - 1) setStepIndex(0);
      setIsPlaying(true);
    } else if (!open) {
      stopSpeaking();
      setIsSpeaking(false);
      setIsPlaying(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, totalSteps]);

  const predictionChallenge = useMemo(() => {
    if (!currentStep) return null;
    if (currentStep.event === 'CONDITION_EVALUATED' && typeof currentStep.conditionResult === 'boolean') {
      return {
        prompt: isTa
          ? `இந்த நிபந்தனையின் முடிவு என்ன? (${currentStep.expression})`
          : `Predict the result of: ${currentStep.expression}`,
        options: ['TRUE', 'FALSE'],
        answer: currentStep.conditionResult ? 'TRUE' : 'FALSE',
      };
    }
    if (currentStep.event === 'VARIABLE_UPDATED' && typeof currentStep.extra?.newValue === 'number') {
      const ans = currentStep.extra.newValue;
      const opts = Array.from(new Set([String(ans), String(ans + 1), String(Math.max(0, ans - 1))]));
      const rot = currentStep.step % opts.length;
      return {
        prompt: isTa
          ? `இந்த வரிக்குப் பிறகு '${currentStep.targetName}' மதிப்பு என்னவாக இருக்கும்?`
          : `What will '${currentStep.targetName}' become after this line?`,
        options: [...opts.slice(rot), ...opts.slice(0, rot)],
        answer: String(ans),
      };
    }
    return null;
  }, [currentStep, isTa]);

  useEffect(() => {
    setQuizGuess(null);
    setQuizRevealed(false);
  }, [stepIndex]);

  // Live chalk typewriter effect — writes every single character completely before moving on
  useEffect(() => {
    if (!open || !chalkLineFull) return;
    setTypedText('');
    let idx = 0;
    playChalkSound();
    const charDelay = Math.max(10, Math.round(20 / speed));
    const timer = setInterval(() => {
      idx += 1;
      setTypedText(chalkLineFull.slice(0, idx));
      if (idx % 14 === 0 && idx < chalkLineFull.length) playChalkSound();
      if (idx >= chalkLineFull.length) clearInterval(timer);
    }, charDelay);
    return () => clearInterval(timer);
  }, [open, chalkLineFull, speed]);

  // Speech-driven step advancement:
  // NEVER cuts off Prof. Viz mid-sentence! When Voice ON, waits until utter.onend + 650ms pause.
  // When Voice OFF, waits long enough for the student to read the entire explanation + chalk line.
  useEffect(() => {
    if (!open || totalSteps === 0) return;
    if (quizMode && predictionChallenge && !quizRevealed) return;

    let cancelled = false;
    let pauseTimer = null;

    const advanceToNext = () => {
      if (cancelled || !isPlaying) return;
      pauseTimer = setTimeout(() => {
        if (cancelled) return;
        setStepIndex((prev) => {
          if (prev >= totalSteps - 1) {
            setIsPlaying(false);
            setBoardEnded(true);
            return prev;
          }
          return prev + 1;
        });
      }, 650);
    };

    if (voiceOn && spokenLine && isSpeechSupported()) {
      const charCount = Math.max(chalkLineFull.length, spokenLine.length);
      const typingMs = Math.max(10, Math.round(20 / speed)) * chalkLineFull.length + 400;
      const safetyFallbackMs = Math.max(typingMs, Math.round((charCount * 140 + 4000) / speed));
      let advanced = false;
      const safeAdvance = () => {
        if (advanced || cancelled) return;
        advanced = true;
        setIsSpeaking(false);
        // Ensure chalk writing has finished too
        const waitLeft = Math.max(0, typingMs - 1200);
        setTimeout(advanceToNext, waitLeft > 0 && !isPlaying ? 0 : Math.min(waitLeft, 600));
      };

      const safetyTimer = setTimeout(safeAdvance, safetyFallbackMs);
      speakText(spokenLine, language, {
        rate: Math.min(1.18, Math.max(0.8, speed)),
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

    // Muted / no speech: comfortable reading duration scaled to full sentence length
    if (isPlaying) {
      const typingMs = Math.max(10, Math.round(20 / speed)) * chalkLineFull.length;
      const readingMs = Math.max(typingMs + 900, Math.round((spokenLine.length * 48 + 1800) / speed));
      pauseTimer = setTimeout(() => {
        if (cancelled) return;
        setStepIndex((prev) => {
          if (prev >= totalSteps - 1) {
            setIsPlaying(false);
            setBoardEnded(true);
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
  }, [
    open,
    isPlaying,
    voiceOn,
    stepIndex,
    language,
    spokenLine,
    chalkLineFull,
    speed,
    totalSteps,
    quizMode,
    quizRevealed,
    predictionChallenge,
    setStepIndex,
  ]);

  function reTeachFromLine(lineNum) {
    const idx = steps.findIndex((s) => s.line === Number(lineNum));
    setStepIndex(idx >= 0 ? idx : 0);
    setBoardEnded(false);
    setIsPlaying(true);
  }

  function handleGuess(opt) {
    if (quizRevealed || !predictionChallenge) return;
    setQuizGuess(opt);
    setQuizRevealed(true);
    if (opt === predictionChallenge.answer) onAwardXp?.(15);
  }

  if (!open || !currentStep) return null;

  const uniqueLines = Array.from(new Set(steps.map((s) => s.line)));

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2 backdrop-blur-sm sm:p-4">
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="flex h-[94vh] w-full max-w-[1400px] flex-col overflow-hidden rounded-3xl border-[6px] border-amber-900/70 bg-[#10202B] text-white shadow-2xl"
        >
          {/* Top Theatre Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/70 px-5 py-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-amber-300" />
              <div>
                <h2 className="text-sm font-extrabold text-amber-200 sm:text-base">
                  {isTa ? 'மெய்நிகர் வகுப்பறை (A → Z கதை விளக்கம்)' : 'Prof. Viz Virtual Classroom (A → Z Story)'}
                </h2>
                <p className="font-mono text-[11px] text-slate-300">
                  Step {currentStep.step} / {totalSteps} · Line {currentStep.line} ·{' '}
                  {boardEnded ? 'Completed!' : isPlaying ? 'Teaching Live...' : 'Paused'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setQuizMode((q) => !q)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  quizMode
                    ? 'border-amber-400 bg-amber-400 text-amber-950'
                    : 'border-white/20 bg-white/10 text-amber-100 hover:bg-white/20'
                }`}
              >
                <Brain className="h-3.5 w-3.5" />
                {isTa ? 'கணிப்பு' : 'Predict Mode'} {quizMode ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={onToggleLanguage}
                className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
              >
                {language === 'en' ? 'தமிழ்' : 'English'}
              </button>
              {isSpeechSupported() && (
                <button
                  type="button"
                  onClick={() => {
                    if (voiceOn) {
                      stopSpeaking();
                      setIsSpeaking(false);
                    }
                    setVoiceOn((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
                >
                  {voiceOn ? <Volume2 className="h-3.5 w-3.5 text-emerald-300" /> : <VolumeX className="h-3.5 w-3.5 text-rose-300" />}
                  {voiceOn ? 'Voice ON' : 'Muted'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-white/10 p-2 text-slate-200 hover:bg-rose-500/80 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 3-Column Living Classroom: Teacher | Full Code + Continuous Dry Run Corner | Chalkboard + Golden Box Stage */}
          <div className="chalkboard-grid grid flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[190px_350px_1fr]">
            {/* Left: Animated Prof. Viz holding chalk */}
            <div className="flex flex-col items-center">
              <ProfViz
                emotion={
                  boardEnded || (quizRevealed && quizGuess === predictionChallenge?.answer)
                    ? 'celebrating'
                    : locExp?.emotion || currentStep.teacherEmotion || 'explaining'
                }
                size={138}
                language={language}
                isSpeaking={isSpeaking || typedText.length < chalkLineFull.length}
              />
              <div className="mt-2 w-full rounded-2xl border border-amber-300/30 bg-white/10 p-3 text-xs leading-relaxed text-amber-50">
                {boardEnded
                  ? isTa
                    ? 'பாடம் முடிந்தது! நன்றாகப் புரிந்ததா? ஏதேனும் சந்தேகம் உள்ளதா?'
                    : 'Lesson Complete! Did you understand the whole story? Any doubts?'
                  : quizMode && predictionChallenge && !quizRevealed
                  ? isTa
                    ? 'முதலில் நீங்கள் கணித்துப் பாருங்கள்!'
                    : 'Predict the answer before I write it!'
                  : spokenLine}
              </div>
            </div>

            {/* Middle: Complete Source Code + Continuous Live Dry Run Corner */}
            <div className="flex flex-col gap-3">
              <div className="flex max-h-[36vh] flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950/75">
                <div className="border-b border-white/10 px-3 py-2 font-mono text-[11px] font-bold text-amber-300">
                  Main.java · Click line to re-teach →
                </div>
                <div className="flex-1 overflow-auto p-2 font-mono text-[11.5px] leading-5">
                  {sourceLines.map((lineText, idx) => {
                    const ln = idx + 1;
                    const active = currentStep.line === ln;
                    return (
                      <div
                        key={ln}
                        ref={(el) => {
                          codeLineRefs.current[ln] = el;
                        }}
                        onClick={() => lineText.trim() && reTeachFromLine(ln)}
                        className={`flex cursor-pointer gap-2 rounded px-1.5 py-0.5 transition ${
                          active
                            ? 'bg-amber-400/25 text-yellow-200 ring-1 ring-amber-400/70'
                            : 'text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <span className={`w-5 shrink-0 text-right ${active ? 'font-bold text-amber-300' : 'text-slate-500'}`}>
                          {ln}
                        </span>
                        <pre className="flex-1 overflow-x-auto whitespace-pre">{lineText || ' '}</pre>
                      </div>
                    );
                  })}
                </div>
              </div>

              <LiveDryRunCorner
                steps={steps}
                stepIndex={stepIndex}
                onSelectStep={(idx) => {
                  setStepIndex(idx);
                  setBoardEnded(false);
                }}
                language={language}
                maxHeightClass="max-h-[26vh]"
              />
            </div>

            {/* Right: Live Chalk Writing + Full Golden Box Visual Stage + Finale Check-in */}
            <div className="flex flex-col gap-3">
              {/* Chalk line */}
              <div className="rounded-2xl border border-yellow-300/60 bg-black/30 px-4 py-3 font-mono text-xs shadow-lg sm:text-sm">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  ✏️ Chalk Writing Live
                </p>
                <div className="font-bold text-yellow-200">
                  {quizMode && predictionChallenge && !quizRevealed
                    ? `[Step ${currentStep.step}] Line ${currentStep.line}:  ${currentStep.expression}   ⇒   ???`
                    : typedText}
                  <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-yellow-200 align-middle" />
                </div>
                {locExp?.purpose && (!quizMode || !predictionChallenge || quizRevealed) && (
                  <p className="mt-1.5 font-sans text-xs text-amber-100/90">
                    🎯 <strong>Why:</strong> {locExp.purpose}
                  </p>
                )}
              </div>

              {/* Predict-Before-Run Quiz */}
              {quizMode && predictionChallenge && (
                <div className="rounded-2xl border border-indigo-300/50 bg-indigo-500/20 p-3.5">
                  <p className="text-xs font-extrabold text-indigo-100">🧠 {predictionChallenge.prompt}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {predictionChallenge.options.map((opt) => {
                      const isPicked = quizGuess === opt;
                      const isCorrect = opt === predictionChallenge.answer;
                      let cls = 'border-white/25 bg-white/10 text-white hover:bg-white/20';
                      if (quizRevealed) {
                        if (isCorrect) cls = 'border-emerald-400 bg-emerald-500/40 text-emerald-50';
                        else if (isPicked) cls = 'border-rose-400 bg-rose-500/40 text-rose-50';
                        else cls = 'border-white/10 bg-white/5 text-slate-400';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleGuess(opt)}
                          className={`inline-flex items-center gap-1 rounded-xl border px-4 py-1.5 font-mono text-xs font-bold transition ${cls}`}
                        >
                          {quizRevealed && isCorrect && <CheckCircle2 className="h-3.5 w-3.5" />}
                          {quizRevealed && isPicked && !isCorrect && <XCircle className="h-3.5 w-3.5" />}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* End-of-Story Real Classroom Check-In INSIDE the Virtual Board */}
              {boardEnded && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border-2 border-emerald-400 bg-emerald-950/60 p-4"
                >
                  <p className="text-sm font-extrabold text-emerald-200">
                    🎉 {isTa ? 'முழு பாடமும் முடிந்தது! புரிந்ததா? சந்தேகம் உள்ளதா?' : 'Lesson Complete! Did you understand the whole story? Any doubts?'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenQuiz?.();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-amber-950 hover:bg-amber-300"
                    >
                      <Award className="h-4 w-4" /> Take 5-Question Quiz
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onAskDoubt?.(currentStep.line);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300/60 bg-indigo-500/30 px-4 py-2 text-xs font-bold text-indigo-100 hover:bg-indigo-500/50"
                    >
                      <MessageCircleQuestion className="h-4 w-4" /> Ask a Doubt
                    </button>
                    <button
                      type="button"
                      onClick={() => reTeachFromLine(uniqueLines[0] || 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
                    >
                      <RotateCcw className="h-4 w-4" /> Replay A → Z
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2.5">
                    <span className="text-[11px] font-bold text-emerald-200">Re-teach from:</span>
                    {uniqueLines.map((ln) => (
                      <button
                        key={ln}
                        type="button"
                        onClick={() => reTeachFromLine(ln)}
                        className="rounded-lg border border-amber-300/50 bg-amber-400/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200 hover:bg-amber-400/30"
                      >
                        L{ln} → End
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Full Interactive Golden Box Visual Stage */}
              <div className="rounded-2xl border border-white/10 bg-black/15 p-3">
                <ExecutionVisualizer step={currentStep} showVariables={true} language={language} />
              </div>
            </div>
          </div>

          {/* Bottom Playback Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-slate-950/75 px-5 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => reTeachFromLine(uniqueLines[0] || 1)}
                className="rounded-xl border border-white/15 bg-white/10 p-2 text-white hover:bg-white/20"
                title="Restart A → Z"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setBoardEnded(false);
                  setStepIndex((i) => Math.max(0, i - 1));
                }}
                disabled={stepIndex === 0}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
              >
                <SkipBack className="h-4 w-4" /> Prev
              </button>
              <button
                type="button"
                onClick={() => {
                  if (stepIndex >= totalSteps - 1) {
                    setStepIndex(0);
                    setBoardEnded(false);
                  }
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-amber-950 shadow hover:bg-amber-300"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                {isPlaying ? 'Pause' : 'Play A → Z'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((i) => {
                    const next = Math.min(totalSteps - 1, i + 1);
                    if (next === totalSteps - 1) setBoardEnded(true);
                    return next;
                  });
                }}
                disabled={stepIndex >= totalSteps - 1}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
              >
                Next <SkipForward className="h-4 w-4" />
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-slate-300">
              Speed
              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="rounded-lg border border-white/20 bg-slate-900 px-2 py-1 text-white"
              >
                <option value={0.75}>0.75×</option>
                <option value={1}>1×</option>
                <option value={1.5}>1.5×</option>
              </select>
            </label>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
