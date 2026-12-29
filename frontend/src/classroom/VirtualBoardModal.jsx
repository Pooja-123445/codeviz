import React, { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import ProfViz from './ProfViz';
import { isSpeechSupported, playChalkSound, speakText, stopSpeaking } from '../utils/speech';

/**
 * VirtualBoardModal — Full-screen Virtual Chalkboard Theatre!
 * Prof. Viz physically glides beside the chalkboard holding white chalk,
 * writes every executed Java line & dry-run note character-by-character,
 * speaks aloud in English or Tamil, and offers a unique "Predict Next Step!"
 * interactive mini-quiz derived strictly from the verified trace.
 */
export default function VirtualBoardModal({
  open,
  onClose,
  steps = [],
  explanations = [],
  stepIndex,
  setStepIndex,
  language,
  onToggleLanguage,
  onAwardXp,
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [typedText, setTypedText] = useState('');
  const [quizMode, setQuizMode] = useState(false);
  const [quizGuess, setQuizGuess] = useState(null);
  const [quizRevealed, setQuizRevealed] = useState(false);

  const isTa = language === 'ta';
  const totalSteps = steps.length;
  const currentStep = steps[Math.min(stepIndex, Math.max(0, totalSteps - 1))] || null;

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

  // Build verified Predict-Before-Run options strictly from the real trace step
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
      // Keep deterministic order shifted by step number so answer isn't always first
      const rot = currentStep.step % opts.length;
      const rotated = [...opts.slice(rot), ...opts.slice(0, rot)];
      return {
        prompt: isTa
          ? `இந்த வரிக்குப் பிறகு '${currentStep.targetName}' மதிப்பு என்னவாக இருக்கும்?`
          : `What will '${currentStep.targetName}' become after this line?`,
        options: rotated,
        answer: String(ans),
      };
    }
    return null;
  }, [currentStep, isTa]);

  // Reset quiz when step changes
  useEffect(() => {
    setQuizGuess(null);
    setQuizRevealed(false);
  }, [stepIndex]);

  // Typewriter chalk-writing animation for the active line
  useEffect(() => {
    if (!open || !chalkLineFull) return;
    setTypedText('');
    let idx = 0;
    playChalkSound();
    const charDelay = Math.max(12, Math.round(28 / speed));
    const timer = setInterval(() => {
      idx += 1;
      setTypedText(chalkLineFull.slice(0, idx));
      if (idx % 12 === 0 && idx < chalkLineFull.length) playChalkSound();
      if (idx >= chalkLineFull.length) clearInterval(timer);
    }, charDelay);
    return () => clearInterval(timer);
  }, [open, chalkLineFull, speed]);

  // Prof. Viz voice narration when modal is open
  useEffect(() => {
    if (!open || !voiceOn || !spokenLine) return;
    if (quizMode && predictionChallenge && !quizRevealed) return;
    speakText(spokenLine, language, {
      rate: Math.min(1.2, Math.max(0.82, speed)),
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  }, [open, voiceOn, stepIndex, language, spokenLine, speed, quizMode, quizRevealed, predictionChallenge]);

  // Auto-play progression
  useEffect(() => {
    if (!open || !isPlaying || totalSteps === 0) return;
    if (quizMode && predictionChallenge && !quizRevealed) return;
    const ms = Math.max(1600, Math.round((voiceOn ? 4600 : 2400) / speed));
    const id = setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= totalSteps - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => clearInterval(id);
  }, [open, isPlaying, voiceOn, speed, totalSteps, quizMode, quizRevealed, predictionChallenge, setStepIndex]);

  // Stop speech when closed
  useEffect(() => {
    if (!open) {
      stopSpeaking();
      setIsSpeaking(false);
      setIsPlaying(false);
    }
  }, [open]);

  function handleGuess(opt) {
    if (quizRevealed || !predictionChallenge) return;
    setQuizGuess(opt);
    setQuizRevealed(true);
    if (opt === predictionChallenge.answer) {
      onAwardXp?.(15);
    }
  }

  if (!open || !currentStep) return null;

  // Vertical glide position so Prof. Viz moves gently as the board fills up
  const writtenCount = Math.min(stepIndex, 6);
  const teacherYOffset = writtenCount * 10;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-5">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.94, opacity: 0 }}
          className="flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border-[6px] border-amber-900/70 bg-[#11202B] text-white shadow-2xl"
        >
          {/* Top Theatre Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/60 px-5 py-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-amber-300" />
              <div>
                <h2 className="text-sm font-extrabold text-amber-200 sm:text-base">
                  {isTa ? 'மெய்நிகர் கரும்பலகை வகுப்பறை' : 'Prof. Viz Virtual Chalkboard Theatre'}
                </h2>
                <p className="font-mono text-[11px] text-slate-300">
                  Step {currentStep.step} / {totalSteps} · Line {currentStep.line}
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
                {isTa ? 'கணிப்பு சவால்' : 'Predict Mode'} {quizMode ? 'ON' : 'OFF'}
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

          {/* Virtual Stage: Prof. Viz + Live Chalkboard */}
          <div className="chalkboard-grid grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-[210px_1fr]">
            {/* Moving Cartoon Teacher holding chalk */}
            <div className="flex flex-col items-center justify-start lg:pt-2">
              <motion.div
                animate={{ y: teacherYOffset }}
                transition={{ type: 'spring', stiffness: 120, damping: 18 }}
                className="flex flex-col items-center"
              >
                <ProfViz
                  emotion={
                    quizRevealed && quizGuess === predictionChallenge?.answer
                      ? 'celebrating'
                      : locExp?.emotion || currentStep.teacherEmotion || 'explaining'
                  }
                  size={150}
                  language={language}
                  isSpeaking={isSpeaking || typedText.length < chalkLineFull.length}
                />
                <div className="mt-3 w-full rounded-2xl border border-amber-300/30 bg-white/10 p-3 text-xs leading-relaxed text-amber-50">
                  {quizMode && predictionChallenge && !quizRevealed
                    ? isTa
                      ? 'முதலில் நீங்கள் கணித்துப் பாருங்கள்! பிறகு நான் எழுதுகிறேன்!'
                      : 'Take a guess first before I reveal the chalk answer!'
                    : spokenLine}
                </div>
              </motion.div>
            </div>

            {/* Chalkboard Writing Area */}
            <div className="flex flex-col justify-between gap-4">
              <div className="rounded-2xl border border-white/15 bg-black/20 p-4 font-mono text-sm">
                <p className="mb-3 border-b border-white/10 pb-2 text-xs font-bold uppercase tracking-widest text-amber-300">
                  ✏️ Live Chalkboard Dry Run
                </p>

                {/* Previously written lines */}
                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1 text-xs">
                  {steps.slice(Math.max(0, stepIndex - 8), stepIndex).map((st) => (
                    <div key={st.step} className="rounded px-2 py-1 text-slate-300/90">
                      <span className="mr-2 font-bold text-emerald-300">[Step {st.step}] L{st.line}:</span>
                      <span>{st.expression}</span>
                      {st.evaluatedResult && (
                        <span className="ml-2 text-amber-200/80">⇒ {st.evaluatedResult}</span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Currently being written in chalk (typewriter effect) */}
                <div className="mt-2 rounded-xl border border-yellow-300/60 bg-yellow-300/10 px-3.5 py-3 text-sm font-bold text-yellow-200 shadow-lg">
                  {quizMode && predictionChallenge && !quizRevealed
                    ? `[Step ${currentStep.step}] Line ${currentStep.line}:  ${currentStep.expression}   ⇒   ???`
                    : typedText}
                  <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-yellow-200 align-middle" />
                </div>

                {/* Unique "Predict Next Step!" Interactive Challenge */}
                {quizMode && predictionChallenge && (
                  <div className="mt-3 rounded-xl border border-indigo-300/50 bg-indigo-500/20 p-3.5 font-sans">
                    <p className="text-xs font-extrabold text-indigo-100">
                      🧠 {predictionChallenge.prompt}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {predictionChallenge.options.map((opt) => {
                        const isPicked = quizGuess === opt;
                        const isCorrect = opt === predictionChallenge.answer;
                        let btnCls = 'border-white/25 bg-white/10 text-white hover:bg-white/20';
                        if (quizRevealed) {
                          if (isCorrect) btnCls = 'border-emerald-400 bg-emerald-500/40 text-emerald-50';
                          else if (isPicked) btnCls = 'border-rose-400 bg-rose-500/40 text-rose-50';
                          else btnCls = 'border-white/10 bg-white/5 text-slate-400';
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleGuess(opt)}
                            className={`inline-flex items-center gap-1 rounded-xl border px-4 py-1.5 font-mono text-xs font-bold transition ${btnCls}`}
                          >
                            {quizRevealed && isCorrect && <CheckCircle2 className="h-3.5 w-3.5" />}
                            {quizRevealed && isPicked && !isCorrect && <XCircle className="h-3.5 w-3.5" />}
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {quizRevealed && (
                      <p className="mt-2 text-xs font-bold text-amber-200">
                        {quizGuess === predictionChallenge.answer
                          ? 'Spot on! +15 XP awarded! 🎉'
                          : `Good try! The verified execution result is ${predictionChallenge.answer}.`}
                      </p>
                    )}
                  </div>
                )}

                {locExp?.purpose && (!quizMode || !predictionChallenge || quizRevealed) && (
                  <p className="mt-3 rounded-lg bg-white/10 px-3 py-2 font-sans text-xs text-amber-100">
                    🎯 <strong>Why this line runs:</strong> {locExp.purpose}
                  </p>
                )}
              </div>

              {/* Golden Box Live Memory Strip */}
              <div className="rounded-2xl border border-amber-300/30 bg-white/5 p-4">
                <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                  ✦ Golden Box Memory Right Now
                </p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(currentStep.variables || {}).map(([k, v]) => {
                    const changed = (currentStep.changedVars || []).includes(k);
                    return (
                      <motion.div
                        key={k}
                        animate={{ scale: changed ? [1, 1.1, 1] : 1 }}
                        className={`rounded-xl px-3 py-1.5 font-mono text-xs font-bold ${
                          changed ? 'golden-box-active text-white' : 'golden-box text-amber-100'
                        }`}
                      >
                        <span className="text-amber-300">{k}</span> ={' '}
                        {Array.isArray(v) ? `[${v.join(', ')}]` : String(v)}
                      </motion.div>
                    );
                  })}
                  {Object.keys(currentStep.variables || {}).length === 0 && (
                    <span className="text-xs text-slate-400">(no variables created yet)</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Playback Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-slate-950/70 px-5 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex(0);
                }}
                className="rounded-xl border border-white/15 bg-white/10 p-2 text-white hover:bg-white/20"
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
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
              >
                <SkipBack className="h-4 w-4" /> Prev
              </button>
              <button
                type="button"
                onClick={() => {
                  if (stepIndex >= totalSteps - 1) setStepIndex(0);
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-amber-950 shadow hover:bg-amber-300"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                {isPlaying ? 'Pause' : 'Play Chalkboard'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((i) => Math.min(totalSteps - 1, i + 1));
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
