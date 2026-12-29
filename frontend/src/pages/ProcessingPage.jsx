import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Loader2, AlertCircle, RotateCcw, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { executeJavaSubmission, requestTeacherExplanations } from '../services/api';
import ProfViz from '../classroom/ProfViz';

const INITIAL_STAGES = [
  { id: 'parse', label: 'Parsing Java source & checking compilation' },
  { id: 'exec', label: 'Running program, test cases & runtime checks' },
  { id: 'trace', label: 'Collecting verified execution trace events' },
  { id: 'ai', label: 'Preparing bilingual (EN/TA) teacher explanations' },
  { id: 'ready', label: 'Preparing animated classroom' },
];

export default function ProcessingPage() {
  const {
    draftQuestion,
    draftCode,
    language,
    setAnalysisResult,
    setExplanations,
    addHistoryEntry,
    refreshHealth,
    awardXp,
    setActiveLineFocus,
  } = useApp();
  const navigate = useNavigate();

  const [stageState, setStageState] = useState(
    INITIAL_STAGES.reduce((acc, s) => ({ ...acc, [s.id]: 'pending' }), {})
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [done, setDone] = useState(false);
  const [execSummary, setExecSummary] = useState(null);
  const startedRef = useRef(false);

  async function runPipeline() {
    setErrorMsg('');
    setDone(false);
    setExecSummary(null);
    setStageState({
      parse: 'running',
      exec: 'pending',
      trace: 'pending',
      ai: 'pending',
      ready: 'pending',
    });

    try {
      // Real execution-service call
      const execData = await executeJavaSubmission({
        sourceCode: draftCode,
        questionText: draftQuestion,
      });

      setStageState((s) => ({
        ...s,
        parse: execData.compilationSuccess ? 'done' : 'error',
        exec: execData.compilationSuccess ? (execData.runtimeSuccess ? 'done' : 'warn') : 'skipped',
        trace: execData.steps?.length > 0 ? 'done' : 'skipped',
        ai: execData.steps?.length > 0 ? 'running' : 'skipped',
      }));

      setAnalysisResult({
        ...execData,
        sourceCode: draftCode,
        questionText: draftQuestion,
      });
      setExecSummary(execData);

      let explainRes = { explanations: [], aiSource: 'SKIPPED' };
      if (execData.steps?.length > 0) {
        try {
          explainRes = await requestTeacherExplanations({
            sourceCode: draftCode,
            questionText: draftQuestion,
            steps: execData.steps,
            language,
          });
          setExplanations(explainRes.explanations || []);
          setStageState((s) => ({ ...s, ai: 'done', ready: 'done' }));
        } catch {
          setExplanations([]);
          setStageState((s) => ({ ...s, ai: 'warn', ready: 'done' }));
        }
      } else {
        setExplanations([]);
        setStageState((s) => ({ ...s, ai: 'skipped', ready: 'done' }));
      }

      addHistoryEntry({
        id: Date.now(),
        question: draftQuestion || 'Java Program',
        createdAt: new Date().toLocaleTimeString(),
        steps: execData.steps?.length || 0,
        compilationSuccess: execData.compilationSuccess,
        traceSource: execData.traceSource,
        completed: false,
      });

      refreshHealth();
      if (execData.compilationSuccess) {
        awardXp(15, 'first-trace');
      } else {
        awardXp(5, 'bug-hunter');
      }
      setDone(true);
    } catch (err) {
      setStageState((s) => ({
        ...s,
        parse: 'error',
        exec: 'skipped',
        trace: 'skipped',
        ai: 'skipped',
        ready: 'error',
      }));
      setErrorMsg(
        err.message ||
          'Could not connect to the Execution Service (http://localhost:8002). Please make sure it is running.'
      );
    }
  }

  useEffect(() => {
    if (!startedRef.current) {
      startedRef.current = true;
      runPipeline();
    }
  }, []);

  return (
    <div className="paper-grid flex min-h-[calc(100vh-65px)] items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl rounded-3xl border border-ink/10 bg-white p-8 shadow-board">
        <div className="flex flex-col items-center text-center">
          <ProfViz emotion={errorMsg ? 'confused' : done ? 'celebrating' : 'thinking'} size={130} language={language} />
          <h1 className="mt-4 text-2xl font-extrabold text-ink">
            {errorMsg
              ? 'Service Unavailable'
              : done
              ? execSummary?.compilationSuccess
                ? 'Your Classroom Is Ready!'
                : 'Compilation Issues Found'
              : 'Analyzing Your Java Program...'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {errorMsg
              ? 'CodeViz never fakes execution results. Start the backend worker and retry.'
              : 'Every stage below reflects real execution progress.'}
          </p>
        </div>

        <ul className="mt-6 space-y-2.5">
          {INITIAL_STAGES.map((stage) => {
            const st = stageState[stage.id];
            return (
              <li
                key={stage.id}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
                  st === 'done'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : st === 'running'
                    ? 'border-primary-200 bg-primary-50 text-primary-900'
                    : st === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : st === 'warn'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-ink/5 bg-canvas/40 text-slate-400'
                }`}
              >
                <span>{stage.label}</span>
                {st === 'done' && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                {st === 'running' && <Loader2 className="h-4 w-4 animate-spin text-primary-600" />}
                {(st === 'error' || st === 'warn') && <AlertCircle className="h-4 w-4 text-current" />}
                {st === 'skipped' && <span className="text-[11px] font-bold uppercase opacity-60">Skipped</span>}
              </li>
            );
          })}
        </ul>

        {errorMsg && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <p className="font-bold">Error details:</p>
            <p className="mt-1">{errorMsg}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={runPipeline}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 font-bold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Retry
              </button>
              <button
                type="button"
                onClick={() => navigate('/studio')}
                className="rounded-lg border border-rose-300 bg-white px-3.5 py-2 font-bold text-rose-700"
              >
                Back to Studio
              </button>
            </div>
          </div>
        )}

        {done && execSummary && !execSummary.compilationSuccess && (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
            <p className="font-extrabold text-rose-800">
              Compilation Error Found — Fix This First Before Visualizing!
            </p>
            {(execSummary.issues || []).slice(0, 3).map((iss, idx) => (
              <div key={idx} className="mt-2 rounded-xl bg-white p-3 border border-rose-200/80">
                <p className="font-mono font-bold text-rose-700">
                  Line {iss.line}: {iss.message}
                </p>
                {iss.suggestion && (
                  <p className="mt-1 text-slate-700">
                    <strong>Hint:</strong> {iss.suggestion}
                  </p>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                const firstLine = execSummary.issues?.[0]?.line || 1;
                setActiveLineFocus(firstLine);
                navigate('/studio');
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700"
            >
              Fix Error on Line {execSummary.issues?.[0]?.line || 1} in Studio
            </button>
          </div>
        )}

        {done && (
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {execSummary?.steps?.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/classroom')}
                className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-primary-700"
              >
                Open Animated Classroom ({execSummary.steps.length} steps)
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/report')}
              className="inline-flex items-center gap-2 rounded-xl border border-ink/15 bg-white px-6 py-3 text-sm font-bold text-ink hover:border-primary-400"
            >
              View Analysis Report
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
