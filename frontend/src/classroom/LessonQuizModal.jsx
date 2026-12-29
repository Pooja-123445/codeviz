import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, XCircle, Award, X, RotateCcw, Sparkles } from 'lucide-react';
import ProfViz from './ProfViz';

/**
 * Generates 5 accurate, trace-grounded multiple-choice questions from the
 * verified execution trace so Prof. Viz can check whether the student truly
 * understood the complete A-to-Z lesson. Never invents values.
 */
function buildFiveQuestions(steps = [], analysisResult = null, language = 'en') {
  const isTa = language === 'ta';
  const questions = [];

  if (steps.length > 0) {
    const first = steps[0];
    const last = steps[steps.length - 1];
    const condStep = steps.find((s) => s.event === 'CONDITION_EVALUATED' && typeof s.conditionResult === 'boolean');
    const updatedStep = [...steps].reverse().find((s) => s.event === 'VARIABLE_UPDATED' && s.targetName);
    const outStep = steps.find((s) => s.event === 'OUTPUT_PRINTED');
    const timeComp = analysisResult?.complexity?.time || 'O(n)';
    const spaceComp = analysisResult?.complexity?.space || 'O(1)';

    // Q1: Total steps executed
    const n = steps.length;
    const stepOpts = Array.from(new Set([String(n), String(Math.max(1, n - 2)), String(n + 3), String(n + 1)]));
    questions.push({
      id: 'q-steps',
      prompt: isTa
        ? 'இந்த நிரல் முழுவதும் எத்தனை execution steps நடந்தன?'
        : 'How many total execution steps ran in this program trace?',
      options: [...stepOpts.slice(1), stepOpts[0]],
      answer: String(n),
      explain: isTa
        ? `முழு கதையும் Step 1 முதல் Step ${n} வரை மொத்தம் ${n} படிகளில் முடிந்தது.`
        : `The complete classroom walkthrough ran from Step 1 through Step ${n} (${n} steps total).`,
      lineRef: last.line,
    });

    // Q2: First line executed
    const fl = first.line;
    const flOpts = Array.from(new Set([`Line ${fl}`, `Line ${fl + 1}`, `Line ${Math.max(1, fl - 1)}`, `Line ${fl + 2}`]));
    questions.push({
      id: 'q-first-line',
      prompt: isTa
        ? 'Execution எந்த வரியிலிருந்து (line) தொடங்கியது?'
        : 'Which line number started the execution trace?',
      options: flOpts,
      answer: `Line ${fl}`,
      explain: isTa
        ? `முதல் செயல் வரி ${fl}-இல் (\`${first.expression}\`) தொடங்கியது.`
        : `Execution began at Line ${fl}: ${first.expression}.`,
      lineRef: fl,
    });

    // Q3: Condition evaluation (or event check)
    if (condStep) {
      const ans = condStep.conditionResult ? 'TRUE' : 'FALSE';
      questions.push({
        id: 'q-cond',
        prompt: isTa
          ? `Step ${condStep.step}-இல் (${condStep.expression}) நிபந்தனையின் முடிவு என்ன?`
          : `At Step ${condStep.step}, what did the condition "${condStep.expression}" evaluate to?`,
        options: ['TRUE', 'FALSE'],
        answer: ans,
        explain: isTa
          ? `அந்தப் படியில் "${condStep.expression}" → ${ans} என்று முடிந்தது.`
          : `At Step ${condStep.step}, "${condStep.expression}" evaluated to ${ans} (${condStep.evaluatedResult || ''}).`,
        lineRef: condStep.line,
      });
    } else {
      questions.push({
        id: 'q-last-event',
        prompt: isTa
          ? `இந்த நிரலின் கடைசி நிகழ்வு (event) என்ன?`
          : 'Which event occurred on the final step of the program?',
        options: Array.from(new Set([last.event, 'ARRAY_INITIALIZED', 'LOOP_ITERATION_START', 'EXCEPTION_RAISED'])),
        answer: last.event,
        explain: `The final step recorded ${last.event} on Line ${last.line}.`,
        lineRef: last.line,
      });
    }

    // Q4: Key final variable or output value
    const outVal = (analysisResult?.stdout || '').trim();
    if (outStep && outVal) {
      const numOut = Number(outVal);
      const outOpts = !Number.isNaN(numOut) && outVal !== ''
        ? Array.from(new Set([outVal, String(numOut + 1), String(numOut - 1), String(numOut + 2)]))
        : Array.from(new Set([outVal, 'null', '0', 'false']));
      questions.push({
        id: 'q-output',
        prompt: isTa
          ? 'இந்த நிரல் திரையில் அச்சிட்ட இறுதி வெளியீடு (output) என்ன?'
          : 'What final output did this program print to the console?',
        options: outOpts,
        answer: outVal,
        explain: isTa
          ? `வரி ${outStep.line}-இல் System.out '${outVal}' என்று வெளியிட்டது.`
          : `On Line ${outStep.line}, the program printed "${outVal}".`,
        lineRef: outStep.line,
      });
    } else if (updatedStep) {
      const finalV = String(updatedStep.variables?.[updatedStep.targetName] ?? '');
      const numV = Number(finalV);
      const vOpts = !Number.isNaN(numV) && finalV !== ''
        ? Array.from(new Set([finalV, String(numV + 1), String(Math.max(0, numV - 1)), String(numV + 2)]))
        : Array.from(new Set([finalV, '0', '1', '-1']));
      questions.push({
        id: 'q-var',
        prompt: isTa
          ? `முடிவில் '${updatedStep.targetName}' variable-இன் மதிப்பு என்ன?`
          : `What was the updated value of '${updatedStep.targetName}' at Step ${updatedStep.step}?`,
        options: vOpts,
        answer: finalV,
        explain: `Variable '${updatedStep.targetName}' became ${finalV} on Line ${updatedStep.line}.`,
        lineRef: updatedStep.line,
      });
    } else {
      questions.push({
        id: 'q-space',
        prompt: isTa
          ? 'இந்த நிரலின் மதிப்பிடப்பட்ட Space Complexity என்ன?'
          : 'What is the estimated Space Complexity of this program?',
        options: Array.from(new Set([spaceComp, 'O(n²)', 'O(log n)', 'O(n)'])),
        answer: spaceComp,
        explain: `Estimated space complexity is ${spaceComp}.`,
        lineRef: first.line,
      });
    }

    // Q5: Time complexity
    questions.push({
      id: 'q-time',
      prompt: isTa
        ? 'இந்த நிரலின் மதிப்பிடப்பட்ட Time Complexity என்ன?'
        : 'What is the estimated Time Complexity of this program?',
      options: Array.from(new Set([timeComp, 'O(1)', 'O(n)', 'O(n²)', 'O(log n)'])).slice(0, 4),
      answer: timeComp,
      explain: isTa
        ? `Loop அமைப்பின் அடிப்படையில் இதன் Time Complexity ${timeComp}.`
        : `Based on the loop structure, the estimated time complexity is ${timeComp}.`,
      lineRef: first.line,
    });
  }

  return questions.slice(0, 5);
}

export default function LessonQuizModal({
  open,
  onClose,
  steps = [],
  analysisResult = null,
  language = 'en',
  onAwardXp,
  onReviewLine,
}) {
  const questions = useMemo(
    () => buildFiveQuestions(steps, analysisResult, language),
    [steps, analysisResult, language]
  );

  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const isTa = language === 'ta';
  const score = questions.reduce(
    (acc, q) => acc + (answers[q.id] === q.answer ? 1 : 0),
    0
  );

  function handleSubmit() {
    if (submitted) return;
    setSubmitted(true);
    const earned = score * 10 + (score === questions.length ? 25 : 0);
    if (earned > 0) onAwardXp?.(earned);
  }

  function handleRetake() {
    setAnswers({});
    setSubmitted(false);
  }

  if (!open) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.94, opacity: 0 }}
          className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-4 border-amber-400/70 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-indigo-600 to-primary-700 px-6 py-4 text-white">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-amber-300" />
              <div>
                <h2 className="text-base font-extrabold">
                  {isTa ? '5-கேள்வி புரிதல் தேர்வு' : '5-Question Lesson Check Quiz'}
                </h2>
                <p className="text-[11px] text-indigo-100">
                  {isTa
                    ? 'இப்போது கற்ற முழு கதையும் நன்றாகப் புரிந்ததா என சோதிப்போம்!'
                    : 'Verify you understood the complete A-to-Z execution story (+XP rewards!)'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            {submitted && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4">
                <div className="flex items-center gap-3">
                  <ProfViz
                    emotion={score >= 4 ? 'celebrating' : 'encouraging'}
                    size={76}
                    language={language}
                    showBadge={false}
                  />
                  <div>
                    <p className="text-lg font-extrabold text-ink">
                      Score: {score} / {questions.length}
                    </p>
                    <p className="text-xs font-semibold text-amber-900">
                      {score === questions.length
                        ? 'Perfect Mastery! Bonus +25 XP earned! 🏆'
                        : score >= 3
                        ? 'Great understanding! Review any missed line below.'
                        : 'No worries — click "Re-teach from Line" on any question to replay!'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRetake}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold text-amber-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Retake
                </button>
              </div>
            )}

            {questions.map((q, idx) => {
              const picked = answers[q.id];
              const isCorrect = picked === q.answer;
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-ink/10 bg-canvas/50 p-4"
                >
                  <p className="text-sm font-bold text-ink">
                    {idx + 1}. {q.prompt}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {q.options.map((opt) => {
                      const active = picked === opt;
                      let cls = 'border-ink/15 bg-white text-ink hover:border-primary-400';
                      if (submitted) {
                        if (opt === q.answer) cls = 'border-emerald-500 bg-emerald-100 text-emerald-900 font-bold';
                        else if (active) cls = 'border-rose-400 bg-rose-100 text-rose-900';
                        else cls = 'border-ink/10 bg-white/60 text-slate-400';
                      } else if (active) {
                        cls = 'border-primary-600 bg-primary-600 text-white font-bold';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={submitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 font-mono text-xs transition ${cls}`}
                        >
                          {submitted && opt === q.answer && <CheckCircle2 className="h-3.5 w-3.5" />}
                          {submitted && active && opt !== q.answer && <XCircle className="h-3.5 w-3.5" />}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {submitted && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className={isCorrect ? 'font-semibold text-emerald-800' : 'text-slate-700'}>
                        {q.explain}
                      </span>
                      {!isCorrect && onReviewLine && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onReviewLine(q.lineRef);
                          }}
                          className="rounded-lg bg-amber-100 px-2.5 py-1 font-bold text-amber-900 hover:bg-amber-200"
                        >
                          Re-teach from Line {q.lineRef} →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-ink/10 bg-slate-50 px-6 py-4">
            <span className="text-xs font-semibold text-slate-500">
              {Object.keys(answers).length} / {questions.length} answered
            </span>
            {!submitted ? (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={Object.keys(answers).length < questions.length}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-5 py-2.5 text-xs font-bold text-white shadow hover:bg-primary-700 disabled:opacity-45"
              >
                <Award className="h-4 w-4" /> Submit Quiz &amp; Earn XP
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-ink px-5 py-2.5 text-xs font-bold text-white"
              >
                Back to Classroom
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
