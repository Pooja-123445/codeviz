import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { Play, Trash2, BookOpenCheck, Sparkles, AlertCircle, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SAMPLE_QUESTIONS } from '../data/sampleQuestions';

export default function StudioPage() {
  const {
    draftQuestion,
    setDraftQuestion,
    draftCode,
    setDraftCode,
    selectedSampleId,
    setSelectedSampleId,
    language,
    health,
    activeLineFocus,
    setActiveLineFocus,
  } = useApp();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [uploadedName, setUploadedName] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const isTa = language === 'ta';

  function loadJavaFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      if (content.trim()) {
        setDraftCode(content);
        setUploadedName(file.name);
        setSelectedSampleId('');
        setActiveLineFocus(null);
        if (!draftQuestion.trim()) {
          setDraftQuestion(`Explain ${file.name}`);
        }
      }
    };
    reader.readAsText(file);
  }

  function handleSelectSample(sampleId) {
    const found = SAMPLE_QUESTIONS.find((q) => q.id === sampleId);
    if (!found) return;
    setSelectedSampleId(found.id);
    setDraftQuestion(found.title);
    setDraftCode(found.code);
    setActiveLineFocus(null);
  }

  function handleSubmit() {
    if (!draftCode.trim()) return;
    navigate('/processing');
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-primary-600">
            {isTa ? 'கோட் சமர்ப்பிப்பு ஸ்டுடியோ' : 'Code Submission Studio'}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">
            {isTa ? 'உங்கள் Java நிரலை இங்கே எழுதுங்கள்' : 'Write or Paste Your Java Program'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isTa
              ? 'பொருத்தமான கேள்வியை உள்ளிட்டு Submit அழுத்தினால் CodeViz அதை உண்மையாக இயக்கி அனிமேஷன் செய்யும்.'
              : 'Add the problem question (optional for explanation) and submit to run real analysis, test cases, and step-by-step tracing.'}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-ink/10 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Language: Java (MVP)
        </div>
      </div>

      {!health.execution && health.checked && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Execution service (<code className="font-mono">:8002</code>) is not reachable right now. Start{' '}
            <code className="font-mono">execution-service</code> and <code className="font-mono">ai-service</code>{' '}
            to run live tracing (see README).
          </span>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left column: Question + Sample Selector */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-600">
              {isTa ? '1. நிரலாக்க கேள்வி' : '1. Programming Question'}
            </label>
            <textarea
              rows={3}
              value={draftQuestion}
              onChange={(e) => setDraftQuestion(e.target.value)}
              placeholder="e.g., Find the maximum number in an array."
              className="w-full rounded-xl border border-ink/15 bg-canvas/50 p-3 text-sm outline-none focus:border-primary-500 focus:bg-white"
            />
            <p className="mt-2 text-[11px] text-slate-500">
              {isTa
                ? 'Edge cases மற்றும் test cases சரிபார்க்க கேள்வி உதவுகிறது.'
                : 'Including the question lets CodeViz auto-check relevant edge cases (e.g., all negative numbers for max-in-array).'}
            </p>
          </div>

          <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
            <div className="mb-3 flex items-center gap-2">
              <BookOpenCheck className="h-4 w-4 text-primary-600" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {isTa ? 'மாதிரி கேள்விகள்' : 'Sample Questions'}
              </span>
            </div>
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {SAMPLE_QUESTIONS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => handleSelectSample(q.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    selectedSampleId === q.id
                      ? 'border-primary-500 bg-primary-50/70'
                      : 'border-ink/10 bg-canvas/30 hover:border-primary-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-primary-700">{q.topic}</span>
                    <span className="text-[10px] font-semibold text-slate-400">{q.difficulty}</span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-ink">
                    {isTa ? q.titleTa : q.title}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: Monaco Editor + .java File Upload */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const f = e.dataTransfer.files?.[0];
            if (f) loadJavaFile(f);
          }}
          className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-soft lg:col-span-8 ${
            dragActive ? 'border-primary-500 ring-2 ring-primary-300' : 'border-ink/10'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-rose-400" />
              <span className="h-3 w-3 rounded-full bg-amber-400" />
              <span className="h-3 w-3 rounded-full bg-emerald-400" />
              <span className="ml-2 font-mono text-xs font-bold text-slate-600">
                {uploadedName || 'Main.java'}
              </span>
              {activeLineFocus && (
                <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800">
                  Focused Line {activeLineFocus}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".java,.txt"
                className="hidden"
                onChange={(e) => {
                  loadJavaFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary-300 bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary-700 hover:bg-primary-100"
              >
                <Upload className="h-3.5 w-3.5" />
                {isTa ? '.java பதிவேற்று' : 'Upload .java File'}
              </button>
              <button
                type="button"
                onClick={() => handleSelectSample(SAMPLE_QUESTIONS[0].id)}
                className="rounded-lg border border-ink/10 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-ink"
              >
                {isTa ? 'மாதிரி ஏற்று' : 'Load Example'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftCode('');
                  setUploadedName('');
                  setActiveLineFocus(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-ink/10 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isTa ? 'அழி' : 'Clear'}
              </button>
            </div>
          </div>

          <div className="min-h-[380px] flex-1">
            <Editor
              height="390px"
              defaultLanguage="java"
              theme="vs-dark"
              value={draftCode}
              onChange={(val) => setDraftCode(val ?? '')}
              options={{
                fontSize: 14,
                fontFamily: 'JetBrains Mono, monospace',
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                automaticLayout: true,
                lineNumbersMinChars: 3,
                padding: { top: 14 },
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 bg-slate-50 px-5 py-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Sparkles className="h-4 w-4 text-primary-600" />
              {isTa
                ? 'உண்மையான Execution Engine + Prof. Viz விளக்கங்கள்'
                : 'Runs real syntax check, test cases, tracing & Prof. Viz narration'}
            </span>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!draftCode.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-6 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-primary-700 disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />
              {isTa ? 'பகுப்பாய்வு செய்' : 'Submit for Analysis'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
