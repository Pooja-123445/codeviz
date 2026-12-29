import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import {
  CheckCircle2,
  XCircle,
  Play,
  Sparkles,
  Flame,
  Lightbulb,
  Eye,
  EyeOff,
  Lock,
  BookOpen,
  Code2,
  RotateCcw,
} from 'lucide-react';
import { DSA_PROBLEMS, DSA_TOPICS } from '../data/dsaProblems';
import { useApp } from '../context/AppContext';
import { executeJavaSubmission } from '../services/api';

function buildBlankTemplate(problem) {
  return `public class Main {\n    public static void main(String[] args) {\n        // Problem: ${problem.title}\n        // Write your Java solution below and click Run!\n        \n    }\n}`;
}

export default function PracticePage() {
  const {
    language,
    gamification,
    awardXp,
    solvedProblems,
    markProblemSolved,
    setDraftCode,
    setDraftQuestion,
  } = useApp();
  const navigate = useNavigate();
  const isTa = language === 'ta';

  const [topic, setTopic] = useState('All');
  const [selected, setSelected] = useState(DSA_PROBLEMS[0]);
  const [code, setCode] = useState(() => buildBlankTemplate(DSA_PROBLEMS[0]));
  const [showSolution, setShowSolution] = useState(false);
  const [running, setRunning] = useState(false);
  const [runOutcome, setRunOutcome] = useState(null);

  const filtered = useMemo(
    () => (topic === 'All' ? DSA_PROBLEMS : DSA_PROBLEMS.filter((p) => p.topic === topic)),
    [topic]
  );

  function selectProblem(prob) {
    setSelected(prob);
    setCode(buildBlankTemplate(prob));
    setShowSolution(false);
    setRunOutcome(null);
  }

  async function handleRunTests() {
    setRunning(true);
    setRunOutcome(null);
    try {
      const res = await executeJavaSubmission({
        sourceCode: code,
        questionText: selected.title,
      });

      const actual = (res.stdout || '').trim();
      const normalResults = selected.normalTests.map((t) => ({
        ...t,
        actual,
        passed: res.compilationSuccess && res.runtimeSuccess && actual === t.expectedOutput.trim(),
      }));
      const hiddenResults = selected.hiddenTests.map((t) => ({
        ...t,
        actual: res.compilationSuccess && res.runtimeSuccess ? '(checked)' : '',
        passed: res.compilationSuccess && res.runtimeSuccess && actual === t.expectedOutput.trim(),
      }));

      const allPassed =
        res.compilationSuccess &&
        res.runtimeSuccess &&
        normalResults.every((t) => t.passed) &&
        hiddenResults.every((t) => t.passed);

      if (allPassed && !solvedProblems.includes(selected.id)) {
        markProblemSolved(selected.id);
        awardXp(35);
      }

      setRunOutcome({
        ...res,
        normalResults,
        hiddenResults,
        allPassed,
      });
    } catch (err) {
      setRunOutcome({
        compilationSuccess: false,
        runtimeSuccess: false,
        error: err.message || 'Execution server unreachable.',
        normalResults: [],
        hiddenResults: [],
        allPassed: false,
      });
    } finally {
      setRunning(false);
    }
  }

  function handleVisualize() {
    setDraftQuestion(selected.title);
    setDraftCode(code);
    navigate('/processing');
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      {/* Daily DSA Motivation Banner */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-amber-300/70 bg-gradient-to-r from-amber-50 via-white to-indigo-50 px-6 py-4 shadow-soft">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-700">
            <Flame className="h-4 w-4 text-rose-500" />
            {isTa ? 'தினசரி DSA சவால் & பயிற்சி' : 'Daily DSA Practice Arena'}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-ink">
            {isTa
              ? '45 Java DSA கணக்குகள் — தினமும் 1 கணக்கு தீர்த்து தொடரை (Streak) பாதுகாக்கவும்!'
              : 'Solve 1 Problem a Day to Keep Your Streak Alive!'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600">
            HashMap (10) · Sliding Window (5) · Two Pointers (5) · Stack (5) · Queue (5) · Linked List (5) · Trees (5) · Graphs (5)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-white px-4 py-2 text-center border border-ink/10">
            <p className="text-lg font-extrabold text-emerald-600">
              {solvedProblems.length}/{DSA_PROBLEMS.length}
            </p>
            <p className="text-[10px] font-bold uppercase text-slate-500">Solved</p>
          </div>
          <div className="rounded-2xl bg-white px-4 py-2 text-center border border-ink/10">
            <p className="text-lg font-extrabold text-amber-600">🔥 {gamification.streakDays}d</p>
            <p className="text-[10px] font-bold uppercase text-slate-500">Streak</p>
          </div>
        </div>
      </div>

      {/* Topic Filter Pills */}
      <div className="mb-4 flex flex-wrap gap-2">
        {DSA_TOPICS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTopic(t)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              topic === t
                ? 'bg-primary-600 text-white shadow-sm'
                : 'border border-ink/10 bg-white text-slate-600 hover:border-primary-400'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Problem List */}
        <div className="max-h-[680px] space-y-2 overflow-y-auto rounded-2xl border border-ink/10 bg-white p-3 shadow-soft lg:col-span-4">
          {filtered.map((p) => {
            const isSolved = solvedProblems.includes(p.id);
            const active = selected.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => selectProblem(p)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-primary-500 bg-primary-50/70'
                    : 'border-ink/10 bg-canvas/30 hover:border-primary-300 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold uppercase text-primary-700">{p.topic}</span>
                  <div className="flex items-center gap-1.5">
                    {isSolved && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-500 border border-ink/5">
                      {p.difficulty}
                    </span>
                  </div>
                </div>
                <p className="mt-1 text-xs font-bold text-ink">{isTa ? p.titleTa : p.title}</p>
              </button>
            );
          })}
        </div>

        {/* Interactive Compiler + Test Runner */}
        <div className="space-y-4 lg:col-span-8">
          <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-[11px] font-bold text-primary-700">
                  {selected.topic} · {selected.difficulty}
                </span>
                <h2 className="mt-1.5 text-xl font-extrabold text-ink">
                  {isTa ? selected.titleTa : selected.title}
                </h2>
                <p className="mt-1 text-sm text-slate-600">{selected.description}</p>
              </div>
              <button
                type="button"
                onClick={handleVisualize}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                <Eye className="h-3.5 w-3.5" />
                {isTa ? 'காட்சியாகப் பார்' : 'Visualize in Classroom'}
              </button>
            </div>

            {/* Gentle Brute-Force → Optimal Reminder */}
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-900">
                <p className="inline-flex items-center gap-1 font-extrabold">
                  <BookOpen className="h-3.5 w-3.5" /> Brute Force Is Okay!
                </p>
                <p className="mt-1">{selected.bruteForceHint}</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950">
                <p className="inline-flex items-center gap-1 font-extrabold">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-600" /> Gentle Optimal Reminder
                </p>
                <p className="mt-1">{selected.optimalHint}</p>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 bg-slate-50 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-slate-600">Main.java</span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  {isTa ? 'நீங்களே எழுதுங்கள்' : 'Write Your Own Solution'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCode(buildBlankTemplate(selected));
                    setRunOutcome(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-ink/15 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-ink"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
                <button
                  type="button"
                  onClick={() => setShowSolution((s) => !s)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    showSolution
                      ? 'border-amber-400 bg-amber-100 text-amber-950'
                      : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  {showSolution ? <EyeOff className="h-3.5 w-3.5" /> : <Code2 className="h-3.5 w-3.5" />}
                  {showSolution
                    ? isTa ? 'குறியீட்டை மறை' : 'Hide Code'
                    : isTa ? 'குறியீட்டைப் பார்' : 'View Code'}
                </button>
                <button
                  type="button"
                  onClick={handleRunTests}
                  disabled={running}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-1.5 text-xs font-bold text-white shadow hover:bg-primary-700 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {running ? 'Running Tests...' : 'Run Normal + Hidden Tests'}
                </button>
              </div>
            </div>
            <Editor
              height="300px"
              defaultLanguage="java"
              theme="vs-dark"
              value={code}
              onChange={(v) => setCode(v ?? '')}
              options={{
                fontSize: 13.5,
                fontFamily: 'JetBrains Mono, monospace',
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                automaticLayout: true,
              }}
            />

            {/* Optional Reference Solution Panel — ONLY visible when user clicks "View Code" */}
            {showSolution ? (
              <div className="border-t border-amber-200 bg-amber-50/70 p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                    <Code2 className="h-4 w-4" />
                    {isTa ? 'முழு சரியான தீர்வு (Full Solution)' : 'Complete Correct Solution'}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(selected.starterCode)}
                      className="rounded-lg border border-amber-400 bg-white px-3 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                    >
                      Copy Code
                    </button>
                    <button
                      type="button"
                      onClick={() => setCode(selected.starterCode)}
                      className="rounded-lg bg-amber-500 px-3 py-1 text-[11px] font-bold text-white hover:bg-amber-600"
                    >
                      {isTa ? 'எடிட்டரில் போடு' : 'Load into Editor'}
                    </button>
                  </div>
                </div>
                <pre className="max-h-60 overflow-auto rounded-xl bg-[#0F172A] p-3.5 font-mono text-xs leading-5 text-amber-100">
                  {selected.starterCode}
                </pre>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 bg-slate-50/80 px-4 py-2.5 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-amber-600" />
                  {isTa
                    ? 'தீர்வு மறைக்கப்பட்டுள்ளது — முதலில் நீங்களே முயற்சி செய்யுங்கள்!'
                    : 'Solution is hidden so you can practice freely. Stuck?'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSolution(true)}
                  className="font-bold text-amber-700 hover:underline"
                >
                  {isTa ? 'View Code அழுத்தி முழு தீர்வைப் பார் →' : 'Click View Code to reveal full solution →'}
                </button>
              </div>
            )}
          </div>

          {/* Test Results Panel */}
          {runOutcome && (
            <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-ink">
                  {runOutcome.allPassed ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      All Normal &amp; Hidden Tests Passed! (+35 XP &amp; Streak Updated)
                    </>
                  ) : (
                    <>
                      <XCircle className="h-5 w-5 text-rose-600" />
                      {runOutcome.compilationSuccess ? 'Some Tests Failed' : 'Compilation Error'}
                    </>
                  )}
                </h3>
                {runOutcome.detectedProgram?.gentleTip && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
                    <Sparkles className="h-3 w-3" /> {runOutcome.detectedProgram.detectedTopic}
                  </span>
                )}
              </div>

              {runOutcome.error && (
                <p className="mt-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-800">{runOutcome.error}</p>
              )}

              {!runOutcome.compilationSuccess && runOutcome.issues?.length > 0 && (
                <div className="mt-3 space-y-2">
                  {runOutcome.issues.map((iss, i) => (
                    <div key={i} className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                      <p className="font-mono font-bold">Line {iss.line}: {iss.message}</p>
                      {iss.suggestion && <p className="mt-0.5 text-slate-700"><strong>Hint:</strong> {iss.suggestion}</p>}
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {runOutcome.normalResults.map((t, i) => (
                  <div
                    key={i}
                    className={`rounded-xl border p-3 text-xs ${
                      t.passed ? 'border-emerald-200 bg-emerald-50/70' : 'border-rose-200 bg-rose-50/70'
                    }`}
                  >
                    <p className="font-bold text-ink">{t.label}</p>
                    <p className="font-mono text-[11px] text-slate-600">
                      Expected: <strong>{t.expectedOutput}</strong> · Got: <strong>{t.actual || '(empty)'}</strong>
                    </p>
                  </div>
                ))}
                {runOutcome.hiddenResults.map((t, i) => (
                  <div
                    key={`h-${i}`}
                    className={`rounded-xl border p-3 text-xs ${
                      t.passed ? 'border-emerald-200 bg-emerald-50/70' : 'border-amber-200 bg-amber-50/70'
                    }`}
                  >
                    <p className="inline-flex items-center gap-1 font-bold text-ink">
                      <Lock className="h-3 w-3" /> {t.label}
                    </p>
                    <p className="font-mono text-[11px] text-slate-600">
                      {t.passed ? 'Passed hidden check ✅' : 'Did not match hidden expectation'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
