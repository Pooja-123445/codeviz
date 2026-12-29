import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  XCircle,
  Terminal,
  ArrowDown,
  ArrowRight,
  Layers,
  AlertTriangle,
  Crown,
  Sparkles,
  Box,
  Compass,
  ScrollText,
} from 'lucide-react';

const CHAMPION_VARS = new Set(['max', 'min', 'sum', 'result', 'answer', 'foundIndex', 'total']);

function getStoryChapter(step, language) {
  const isTa = language === 'ta';
  const extra = step.extra || {};
  if (extra.storyTitleEn) {
    return {
      badge: extra.storyBadge || 'STORY CHAPTER',
      title: isTa ? extra.storyTitleTa || extra.storyTitleEn : extra.storyTitleEn,
      icon: '✨',
    };
  }
  switch (step.event) {
    case 'ARRAY_INITIALIZED':
      return {
        badge: isTa ? 'தங்கப் பெட்டி வரிசை' : 'TREASURE ROW CREATED',
        title: isTa
          ? `${step.targetName} என்ற எண்களின் தங்கப் பெட்டி வரிசை தயாரானது!`
          : `A row of numbered Golden Boxes named "${step.targetName}" appears!`,
        icon: '🧰',
      };
    case 'VARIABLE_INITIALIZED':
      return {
        badge: isTa ? 'புதிய தங்கப் பெட்டி' : 'GOLDEN BOX UNLOCKED',
        title: isTa
          ? `"${step.targetName}" என்ற பெயரிட்ட தங்கப் பெட்டிக்குள் முதல் மதிப்பு வைக்கப்பட்டது!`
          : `We label a Golden Box "${step.targetName}" and drop its starting treasure inside!`,
        icon: '✨',
      };
    case 'VARIABLE_UPDATED':
      if (CHAMPION_VARS.has(step.targetName)) {
        return {
          badge: isTa ? 'புதிய சாம்பியன்!' : 'NEW CHAMPION CROWNED',
          title: isTa
            ? `கொண்டாட்டம்! "${step.targetName}" பெட்டி புதிய பெரிய மதிப்பை பெற்றது!`
            : `Crown update! "${step.targetName}" gets a gleaming new treasure!`,
          icon: '👑',
        };
      }
      return {
        badge: isTa ? 'பெட்டி புதுப்பிப்பு' : 'BOX UPDATED',
        title: isTa
          ? `"${step.targetName}" பெட்டியின் மதிப்பு மாற்றப்பட்டது!`
          : `The explorer updates the value inside "${step.targetName}".`,
        icon: '🪄',
      };
    case 'ARRAY_UPDATED':
      return {
        badge: isTa ? 'வரிசை மாற்றம்' : 'PEDESTAL UPDATED',
        title: isTa
          ? `${step.targetName}[${extra.updatedIndex}] பெட்டி புதுப்பிக்கப்பட்டது!`
          : `Golden Box ${step.targetName}[${extra.updatedIndex}] swaps in a fresh value!`,
        icon: '🔄',
      };
    case 'LOOP_ITERATION_START':
      return {
        badge: isTa ? 'பயணியின் நகர்வு' : 'EXPLORER JOURNEY',
        title: isTa
          ? `விளக்கு ஏந்திய பயணி அடுத்த தங்கப் பெட்டியைப் பார்க்க நகர்கிறார்!`
          : `The lantern moves onward to inspect the next Golden Box!`,
        icon: '🧭',
      };
    case 'LOOP_COMPLETED':
      return {
        badge: isTa ? 'பயணம் நிறைவு' : 'JOURNEY COMPLETE',
        title: isTa
          ? `எல்லாப் பெட்டிகளையும் பார்த்து முடித்தோம் — கதை அடுத்த கட்டத்திற்கு செல்கிறது!`
          : `Every box in sight has been checked — stepping out of the loop!`,
        icon: '🏁',
      };
    case 'CONDITION_EVALUATED':
      return {
        badge: isTa ? 'தங்க முடிவு வாயில்' : 'GOLDEN DECISION GATE',
        title:
          step.conditionResult === true
            ? isTa
              ? `பச்சைக் கதவு திறந்தது! நிபந்தனை TRUE!`
              : `The Green Door opens! The condition is TRUE!`
            : step.conditionResult === false
            ? isTa
              ? `சிவப்புத் தடை — பழைய மதிப்பு பாதுகாக்கப்படுகிறது!`
              : `Gate stays closed! Keeping our current golden treasure.`
            : isTa
            ? `முடிவு வாயிலில் நிற்கிறோம்!`
            : `Standing at a fork in the story road!`,
        icon: step.conditionResult === true ? '🚪' : '🛡️',
      };
    case 'OUTPUT_PRINTED':
      return {
        badge: isTa ? 'தங்கச் சுருள் வெளியீடு' : 'THE GRAND REVEAL',
        title: isTa
          ? `தங்கச் சுருள் விரிந்து இறுதி விடையைக் காட்டுகிறது!`
          : `The Golden Scroll unfurls to reveal the program's output!`,
        icon: '📜',
      };
    case 'STACK_PUSH':
    case 'STACK_POP':
    case 'STACK_INITIALIZED':
      return {
        badge: 'LIFO TOWER',
        title: isTa ? 'தங்கத் தட்டு கோபுரம் (Stack) மாறுகிறது!' : 'The Golden Plate Tower (Stack) shifts!',
        icon: '🥞',
      };
    case 'QUEUE_ENQUEUE':
    case 'QUEUE_DEQUEUE':
    case 'QUEUE_INITIALIZED':
      return {
        badge: 'FIFO PARADE',
        title: isTa ? 'வரிசைப் பயணம் (Queue) நகர்கிறது!' : 'The Golden Waiting Line (Queue) moves forward!',
        icon: '🚶',
      };
    case 'EXCEPTION_RAISED':
      return {
        badge: isTa ? 'கவனம்!' : 'STORY TWIST: ERROR',
        title: isTa ? 'எதிர்பாராத runtime error!' : 'Plot twist! The program bumped into a runtime error!',
        icon: '⚡',
      };
    default:
      return {
        badge: isTa ? 'கதைக் கட்டம்' : 'STORY MOMENT',
        title: isTa ? `வரி ${step.line}-இல் நிகழும் செயல்பாடு` : `Action unfolding on line ${step.line}`,
        icon: '✨',
      };
  }
}

const VAR_PALETTES = [
  { box: 'border-2 border-sky-400 bg-sky-500/20 shadow-lg shadow-sky-950/30', label: 'text-sky-200', chip: 'bg-sky-950/70 text-sky-200' },
  { box: 'border-2 border-emerald-400 bg-emerald-500/20 shadow-lg shadow-emerald-950/30', label: 'text-emerald-200', chip: 'bg-emerald-950/70 text-emerald-200' },
  { box: 'border-2 border-violet-400 bg-violet-500/20 shadow-lg shadow-violet-950/30', label: 'text-violet-200', chip: 'bg-violet-950/70 text-violet-200' },
  { box: 'border-2 border-rose-400 bg-rose-500/20 shadow-lg shadow-rose-950/30', label: 'text-rose-200', chip: 'bg-rose-950/70 text-rose-200' },
  { box: 'border-2 border-cyan-400 bg-cyan-500/20 shadow-lg shadow-cyan-950/30', label: 'text-cyan-200', chip: 'bg-cyan-950/70 text-cyan-200' },
];

function getVarPalette(name, isChampion, isChanged, storyMode) {
  if (!storyMode) {
    return isChanged
      ? { box: 'border-2 border-emerald-400 bg-emerald-500/20', label: 'text-emerald-200', chip: 'bg-emerald-950/70 text-emerald-200' }
      : { box: 'border-2 border-white/15 bg-slate-800/70', label: 'text-indigo-200', chip: 'bg-slate-900 text-slate-200' };
  }
  // Reserve shimmering Gold for champion trackers (max, min, sum, result, foundIndex)
  if (isChampion) {
    return {
      box: isChanged ? 'golden-box-active' : 'golden-box',
      label: 'text-amber-200',
      chip: 'bg-amber-950/70 text-yellow-300',
    };
  }
  // Loop indices get crisp Emerald Green
  if (['i', 'j', 'k', 'left', 'right', 'mid', 'idx', 'start', 'end'].includes(name)) {
    return {
      box: `border-2 border-emerald-400 ${isChanged ? 'bg-emerald-500/35 ring-2 ring-emerald-300/60' : 'bg-emerald-500/20'} shadow-lg shadow-emerald-950/30`,
      label: 'text-emerald-200',
      chip: 'bg-emerald-950/70 text-emerald-200',
    };
  }
  let hash = 0;
  for (let c = 0; c < name.length; c++) hash = (hash * 31 + name.charCodeAt(c)) | 0;
  const base = VAR_PALETTES[Math.abs(hash) % VAR_PALETTES.length];
  return isChanged
    ? { ...base, box: `${base.box} ring-2 ring-white/70` }
    : base;
}

export default function ExecutionVisualizer({ step, showVariables = true, language = 'en' }) {
  const [storyMode, setStoryMode] = useState(true);

  if (!step) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-slate-500/40 text-slate-300">
        {language === 'ta' ? 'இன்னும் execution step இல்லை.' : 'No execution steps available yet.'}
      </div>
    );
  }

  const variables = step.variables || {};
  const varTypes = step.variableTypes || {};
  const changed = new Set(step.changedVars || []);
  const chapter = getStoryChapter(step, language);

  const arrays = [];
  const stacks = [];
  const queues = [];
  const hashmaps = [];
  const hashsets = [];
  const scalars = [];

  Object.entries(variables).forEach(([name, value]) => {
    const kind = varTypes[name] || (Array.isArray(value) ? 'array' : typeof value);
    if (kind === 'stack') stacks.push({ name, value: Array.isArray(value) ? value : [] });
    else if (kind === 'queue') queues.push({ name, value: Array.isArray(value) ? value : [] });
    else if (kind === 'hashmap') hashmaps.push({ name, value: Array.isArray(value) ? value : [] });
    else if (kind === 'hashset') hashsets.push({ name, value: Array.isArray(value) ? value : [] });
    else if (Array.isArray(value)) arrays.push({ name, value });
    else scalars.push({ name, value, kind });
  });

  const activePointerIdx = typeof step.pointerIndex === 'number' ? step.pointerIndex : null;
  const activePointerName = step.pointerName || 'i';

  return (
    <div className="space-y-4">
      {/* Top Bar: Creative Golden Story Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          {storyMode
            ? language === 'ta'
              ? 'தங்கப் பெட்டி கதைக் காட்சி'
              : 'Golden Box Story Stage'
            : 'Classic Execution Board'}
        </div>
        <button
          type="button"
          onClick={() => setStoryMode((m) => !m)}
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-[11px] font-bold text-amber-200 transition hover:bg-amber-400/25"
        >
          {storyMode ? <Layers className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
          {storyMode ? 'Switch to Classic' : 'Switch to Golden Story'}
        </button>
      </div>

      {/* Creative Living Story Chapter Banner */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${step.step}-${step.event}-${storyMode}`}
          initial={{ opacity: 0, y: 10, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24 }}
          className={
            storyMode
              ? 'story-ribbon rounded-2xl px-4 py-3.5 text-amber-50'
              : `flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                  step.visualType === 'error'
                    ? 'border-rose-400/50 bg-rose-500/20 text-rose-100'
                    : step.conditionResult === true
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100'
                    : 'border-indigo-400/35 bg-indigo-500/15 text-indigo-100'
                }`
          }
        >
          {storyMode ? (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/25 text-xl shadow-inner">
                  {chapter.icon}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-950">
                      {chapter.badge}
                    </span>
                    <span className="font-mono text-[11px] text-amber-200/90">Line {step.line}</span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-white">{chapter.title}</p>
                  <p className="mt-0.5 font-mono text-xs text-amber-200/90">{step.expression}</p>
                </div>
              </div>
              {step.evaluatedResult && (
                <span className="rounded-xl border border-amber-300/50 bg-slate-950/60 px-3 py-1.5 font-mono text-xs font-extrabold text-amber-300 shadow">
                  {step.evaluatedResult}
                </span>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                {step.visualType === 'error' ? (
                  <AlertTriangle className="h-5 w-5 text-rose-300" />
                ) : step.conditionResult === true ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-300" />
                ) : step.conditionResult === false ? (
                  <XCircle className="h-5 w-5 text-amber-300" />
                ) : (
                  <Layers className="h-5 w-5 text-indigo-300" />
                )}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                    {step.event.replaceAll('_', ' ')} · Line {step.line}
                  </p>
                  <p className="font-mono text-sm font-semibold">{step.expression}</p>
                </div>
              </div>
              {step.evaluatedResult && (
                <span className="rounded-lg bg-black/30 px-3 py-1 font-mono text-xs font-bold">
                  {step.evaluatedResult}
                </span>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Golden Decision Fork Gate for `if` conditions in Story Mode */}
      {storyMode && step.event === 'CONDITION_EVALUATED' && (
        <div className="grid grid-cols-2 gap-3">
          <div
            className={`rounded-xl border-2 px-4 py-2.5 text-center transition ${
              step.conditionResult === true
                ? 'border-emerald-400 bg-emerald-500/25 shadow-lg shadow-emerald-900/40'
                : 'border-white/10 bg-white/5 opacity-45'
            }`}
          >
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
              ✅ YES Door (TRUE)
            </p>
            <p className="text-xs font-semibold text-white">
              {step.conditionResult === true ? 'Path Opened → Enter if!' : 'Closed'}
            </p>
          </div>
          <div
            className={`rounded-xl border-2 px-4 py-2.5 text-center transition ${
              step.conditionResult === false
                ? 'border-rose-500 bg-rose-500/25 shadow-lg shadow-rose-900/40'
                : 'border-white/10 bg-white/5 opacity-45'
            }`}
          >
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-300">
              ❌ NO Door (FALSE)
            </p>
            <p className="text-xs font-semibold text-white">
              {step.conditionResult === false ? 'Skipped → Keep Current Value' : 'Not taken'}
            </p>
          </div>
        </div>
      )}

      {/* Arrays Visualization — Distinct Royal/Sky Blue Boxes + Emerald Pointer */}
      {arrays.map(({ name, value }) => (
        <div key={name} className="rounded-2xl border border-sky-400/30 bg-sky-950/20 p-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-sky-300">
              <Box className="h-4 w-4" /> int[] {name}
            </span>
            <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-bold text-sky-200">
              {value.length} Array Boxes
            </span>
          </div>
          <div className="overflow-x-auto pb-2">
            <div className="inline-flex min-w-max items-end gap-3 pt-10">
              {value.map((item, idx) => {
                const isPointed = activePointerIdx === idx;
                const isUpdated = step.event === 'ARRAY_UPDATED' && step.extra?.updatedIndex === idx;
                return (
                  <div key={idx} className="relative flex flex-col items-center">
                    <div className="mb-1 flex h-10 items-end justify-center">
                      {isPointed && (
                        <motion.div
                          layoutId={`pointer-${name}`}
                          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                          className="flex flex-col items-center"
                        >
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-emerald-950 shadow-lg">
                            <Compass className="h-3 w-3" /> {activePointerName}={idx}
                          </span>
                          <ArrowDown className="h-4 w-4 text-emerald-300" />
                        </motion.div>
                      )}
                    </div>

                    <motion.div
                      animate={{
                        scale: isUpdated ? [1, 1.18, 1] : isPointed ? 1.1 : 1,
                        rotate: isUpdated ? [0, -3, 3, 0] : 0,
                      }}
                      transition={{ duration: 0.32 }}
                      className={`relative flex h-16 w-16 items-center justify-center rounded-2xl font-mono text-xl font-extrabold ${
                        isUpdated
                          ? 'golden-box-active text-white'
                          : isPointed && storyMode
                          ? 'border-2 border-emerald-300 bg-emerald-500/35 text-white shadow-lg shadow-emerald-500/40'
                          : storyMode
                          ? 'border-2 border-sky-400 bg-sky-500/25 text-sky-50 shadow-md shadow-sky-950/40'
                          : isPointed
                          ? 'border-2 border-emerald-400 bg-emerald-400/20 text-emerald-100'
                          : 'border-2 border-white/20 bg-slate-800/80 text-white'
                      }`}
                    >
                      {String(item)}
                    </motion.div>

                    <span
                      className={`mt-1.5 font-mono text-xs ${
                        isPointed ? 'font-bold text-emerald-300' : 'text-sky-300/80'
                      }`}
                    >
                      [{idx}]
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}

      {/* Stack Visualization — Vibrant Cyan/Teal LIFO Tower */}
      {stacks.map(({ name, value }) => (
        <div key={name} className="rounded-2xl border border-cyan-400/30 bg-cyan-950/20 p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-sm font-bold text-cyan-300">Stack {name} (LIFO Tower)</span>
            <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
              size = {value.length}
            </span>
          </div>
          <div className="mx-auto flex min-h-[120px] max-w-xs flex-col-reverse items-center gap-2 rounded-xl border-x-4 border-b-4 border-cyan-400/70 bg-slate-900/60 px-6 py-4">
            <AnimatePresence>
              {value.map((item, idx) => (
                <motion.div
                  key={`${idx}-${item}`}
                  initial={{ opacity: 0, y: -28, scale: 0.88 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -36, scale: 0.8 }}
                  className="flex w-44 items-center justify-between rounded-xl border-2 border-cyan-300 bg-cyan-500/30 px-4 py-2 font-mono font-bold text-cyan-50 shadow-lg"
                >
                  <span>{String(item)}</span>
                  {idx === value.length - 1 && (
                    <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-950">
                      TOP
                    </span>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
            {value.length === 0 && <span className="text-xs text-slate-400">(empty stack)</span>}
          </div>
        </div>
      ))}

      {/* Queue Visualization — Vibrant Violet/Purple FIFO Parade */}
      {queues.map(({ name, value }) => (
        <div key={name} className="rounded-2xl border border-purple-400/30 bg-purple-950/20 p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-sm font-bold text-purple-300">Queue {name} (FIFO Parade)</span>
            <span className="rounded-full bg-purple-500/20 px-2.5 py-0.5 text-[11px] font-bold text-purple-200">
              Front → Back
            </span>
          </div>
          <div className="flex min-h-[76px] flex-wrap items-center gap-2 rounded-xl border-y-2 border-dashed border-purple-400/60 bg-slate-900/60 px-4 py-4">
            <span className="mr-1 text-[10px] font-bold uppercase text-emerald-300">OUT ←</span>
            <AnimatePresence>
              {value.map((item, idx) => (
                <motion.div
                  key={`${idx}-${item}`}
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  className="inline-flex items-center gap-2"
                >
                  <div className="rounded-xl border-2 border-purple-300 bg-purple-500/30 px-4 py-2 font-mono font-bold text-purple-50 shadow">
                    {String(item)}
                  </div>
                  {idx < value.length - 1 && <ArrowRight className="h-4 w-4 text-purple-300" />}
                </motion.div>
              ))}
            </AnimatePresence>
            {value.length === 0 && <span className="text-xs text-slate-400">(empty queue)</span>}
            <span className="ml-auto text-[10px] font-bold uppercase text-amber-300">← IN</span>
          </div>
        </div>
      ))}

      {/* HashMap Visualization — Coral/Rose Key→Value Cards */}
      {hashmaps.map(({ name, value }) => (
        <div key={name} className="rounded-2xl border border-rose-400/30 bg-rose-950/20 p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-sm font-bold text-rose-300">HashMap {name} (Key → Value)</span>
            <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-bold text-rose-200">
              {value.length} entries
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {value.map((entry, idx) => (
              <motion.div
                key={`${idx}-${entry}`}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-xl border-2 border-rose-300 bg-rose-500/25 px-3.5 py-2 font-mono text-xs font-bold text-rose-50 shadow"
              >
                {String(entry)}
              </motion.div>
            ))}
            {value.length === 0 && <span className="text-xs text-slate-400">(empty map)</span>}
          </div>
        </div>
      ))}

      {/* HashSet Visualization — Pink/Rose Unique Bubbles */}
      {hashsets.map(({ name, value }) => (
        <div key={name} className="rounded-2xl border border-fuchsia-400/30 bg-fuchsia-950/20 p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-sm font-bold text-fuchsia-300">HashSet {name} (Unique Bag)</span>
            <span className="rounded-full bg-fuchsia-500/20 px-2.5 py-0.5 text-[11px] font-bold text-fuchsia-200">
              {value.length} unique
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {value.map((item, idx) => (
              <motion.div
                key={`${idx}-${item}`}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-full border-2 border-fuchsia-300 bg-fuchsia-500/25 px-4 py-1.5 font-mono text-xs font-bold text-fuchsia-50 shadow"
              >
                {String(item)}
              </motion.div>
            ))}
            {value.length === 0 && <span className="text-xs text-slate-400">(empty set)</span>}
          </div>
        </div>
      ))}

      {/* Color-Coded Memory Boxes (Gold for Champion Trackers, Green for Pointers, Blue/Violet/Rose for Others) */}
      {showVariables && scalars.length > 0 && (
        <div className="rounded-2xl border border-white/15 bg-white/5 p-5">
          <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            {language === 'ta' ? 'வண்ண நினைவகப் பெட்டிகள் (Color-Coded Memory)' : 'Color-Coded Memory Boxes'}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {scalars.map(({ name, value, kind }) => {
              const isChanged = changed.has(name);
              const isChampion = CHAMPION_VARS.has(name);
              const palette = getVarPalette(name, isChampion, isChanged, storyMode);
              const oldVal = isChanged && step.extra?.oldValue !== undefined ? step.extra.oldValue : null;
              return (
                <motion.div
                  key={name}
                  animate={{
                    scale: isChanged ? [1, 1.1, 1] : 1,
                    y: isChanged ? [0, -5, 0] : 0,
                  }}
                  transition={{ duration: 0.34 }}
                  className={`relative overflow-hidden rounded-2xl px-3.5 py-3 ${palette.box}`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className={`inline-flex items-center gap-1 truncate font-mono text-xs font-extrabold ${palette.label}`}>
                      {isChampion && storyMode && <Crown className="h-3.5 w-3.5 shrink-0 text-yellow-300" />}
                      {name}
                    </span>
                    <span className="text-[9px] font-semibold uppercase text-white/70">{kind}</span>
                  </div>

                  <p className="mt-1 truncate font-mono text-lg font-extrabold text-white">
                    {value === '' ? '""' : String(value)}
                  </p>

                  {isChanged && (
                    <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${palette.chip}`}>
                      {oldVal !== null ? `${oldVal} → ${value}` : '✦ New!'}
                    </span>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Golden Parchment Scroll Output */}
      {step.stdoutSoFar !== undefined && step.stdoutSoFar !== '' && (
        <motion.div
          initial={{ opacity: 0, scaleY: 0.7 }}
          animate={{ opacity: 1, scaleY: 1 }}
          className={
            storyMode
              ? 'golden-scroll rounded-2xl px-5 py-3.5'
              : 'rounded-xl border border-emerald-400/30 bg-slate-950/70 px-4 py-3'
          }
        >
          <div
            className={`mb-1 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider ${
              storyMode ? 'text-amber-900' : 'text-emerald-300'
            }`}
          >
            {storyMode ? <ScrollText className="h-4 w-4" /> : <Terminal className="h-3.5 w-3.5" />}
            {language === 'ta' ? 'தங்கச் சுருள் வெளியீடு (Output)' : 'Golden Scroll Output'}
          </div>
          <pre
            className={`whitespace-pre-wrap font-mono text-base font-extrabold ${
              storyMode ? 'text-amber-950' : 'text-emerald-100'
            }`}
          >
            {step.stdoutSoFar}
          </pre>
        </motion.div>
      )}
    </div>
  );
}
