import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  Terminal,
  Cpu,
  Clock,
  ArrowLeft,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const ISSUE_BADGE = {
  CONFIRMED_COMPILER_ERROR: { label: 'Confirmed Compiler Error', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  CONFIRMED_RUNTIME_ERROR: { label: 'Confirmed Runtime Error', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  FAILED_TEST_CASE: { label: 'Failed Test Case', cls: 'bg-orange-100 text-orange-800 border-orange-200' },
  POTENTIAL_LOGICAL_ISSUE: { label: 'Potential Logical Issue', cls: 'bg-amber-100 text-amber-900 border-amber-200' },
  AI_SUGGESTION: { label: 'Unverified AI Suggestion', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
};

export default function ReportPage() {
  const { analysisResult, setActiveLineFocus, language } = useApp();
  const navigate = useNavigate();

  if (!analysisResult) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Info className="mx-auto h-10 w-10 text-primary-600" />
        <h1 className="mt-4 text-2xl font-extrabold text-ink">No Analysis Report Yet</h1>
        <p className="mt-2 text-sm text-slate-600">Submit a Java program in the Code Studio to generate a real report.</p>
        <Link
          to="/studio"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-3 text-sm font-bold text-white"
        >
          Go to Code Studio
        </Link>
      </div>
    );
  }

  const {
    compilationSuccess,
    runtimeSuccess,
    stdout,
    stderr,
    executionTimeMs,
    complexity,
    issues = [],
    testResults = [],
    steps = [],
    traceSource,
    questionText,
  } = analysisResult;

  function jumpToLine(line) {
    setActiveLineFocus(line);
    navigate('/studio');
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/studio" className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Code Studio
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">
            {language === 'ta' ? 'கோட் பகுப்பாய்வு அறிக்கை' : 'Code Analysis Report'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {questionText || 'Java Submission'} · Source: <code className="font-mono text-xs">{traceSource}</code>
          </p>
        </div>

        {steps.length > 0 && (
          <button
            type="button"
            onClick={() => navigate('/classroom')}
            className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-3 text-sm font-bold text-white shadow-md hover:bg-primary-700"
          >
            <Play className="h-4 w-4 fill-current" />
            Launch Animated Classroom ({steps.length} steps)
          </button>
        )}
      </div>

      {/* Status Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
          <p className="text-xs font-bold uppercase text-slate-400">Compilation</p>
          <p className={`mt-2 flex items-center gap-2 text-lg font-extrabold ${compilationSuccess ? 'text-emerald-600' : 'text-rose-600'}`}>
            {compilationSuccess ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
            {compilationSuccess ? 'Passed' : 'Failed'}
          </p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
          <p className="text-xs font-bold uppercase text-slate-400">Runtime</p>
          <p className={`mt-2 flex items-center gap-2 text-lg font-extrabold ${runtimeSuccess ? 'text-emerald-600' : 'text-rose-600'}`}>
            {runtimeSuccess ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
            {compilationSuccess ? (runtimeSuccess ? 'OK' : 'Error') : 'Skipped'}
          </p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
          <p className="text-xs font-bold uppercase text-slate-400">Estimated Complexity</p>
          <p className="mt-2 flex items-center gap-2 font-mono text-lg font-extrabold text-primary-700">
            <Cpu className="h-5 w-5" />
            {complexity?.time || 'O(n)'} / {complexity?.space || 'O(1)'}
          </p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
          <p className="text-xs font-bold uppercase text-slate-400">Trace Time</p>
          <p className="mt-2 flex items-center gap-2 font-mono text-lg font-extrabold text-ink">
            <Clock className="h-5 w-5 text-slate-500" />
            {executionTimeMs ?? 0} ms
          </p>
        </div>
      </div>

      {/* Honest Disclaimer about logical correctness */}
      <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs text-indigo-900">
        <strong>Transparency note:</strong> Passing compilation does <em>not</em> guarantee logical correctness.
        Confirmed compiler/runtime errors and failed test cases are clearly separated from heuristic logical warnings below.
      </div>

      {/* Issues List */}
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white p-6 shadow-soft">
        <h2 className="text-lg font-bold text-ink">Findings &amp; Issues ({issues.length})</h2>
        {issues.length === 0 ? (
          <p className="mt-3 text-sm font-medium text-emerald-700">
            No confirmed errors or heuristic warnings detected for this program!
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {issues.map((issue, idx) => {
              const badge = ISSUE_BADGE[issue.category] || ISSUE_BADGE.POTENTIAL_LOGICAL_ISSUE;
              return (
                <div key={idx} className="rounded-xl border border-ink/10 bg-canvas/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                      {badge.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => jumpToLine(issue.line)}
                      className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-bold text-primary-700 shadow-sm hover:bg-primary-50"
                    >
                      Line {issue.line} → Open
                    </button>
                  </div>
                  <p className="mt-2 text-sm font-bold text-ink">{issue.message}</p>
                  {issue.suggestion && (
                    <p className="mt-1 text-xs text-slate-600">
                      <strong>Suggestion:</strong> {issue.suggestion}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Test Cases & Output */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-soft">
          <h2 className="text-lg font-bold text-ink">Test-Case Results</h2>
          {testResults.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No automated test cases matched this custom problem description yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {testResults.map((tc, i) => (
                <div
                  key={i}
                  className={`rounded-xl border p-3.5 ${
                    tc.passed ? 'border-emerald-200 bg-emerald-50/60' : 'border-rose-200 bg-rose-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-ink">{tc.label}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        tc.passed ? 'bg-emerald-200 text-emerald-900' : 'bg-rose-200 text-rose-900'
                      }`}
                    >
                      {tc.passed ? 'PASS' : 'FAIL'} · {tc.caseType}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-600">Input: {tc.inputData}</p>
                  <p className="font-mono text-xs text-slate-700">
                    Expected: <strong>{tc.expectedOutput}</strong> | Actual:{' '}
                    <strong>{tc.actualOutput || tc.errorMessage || '(empty)'}</strong>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-soft">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <Terminal className="h-5 w-5 text-emerald-600" />
            Program Output
          </h2>
          <pre className="mt-4 min-h-[120px] whitespace-pre-wrap rounded-xl bg-slate-900 p-4 font-mono text-sm text-emerald-300">
            {stdout || (stderr ? '' : '(no output)')}
            {stderr && <span className="block text-rose-300">{stderr}</span>}
          </pre>
        </div>
      </div>
    </div>
  );
}
