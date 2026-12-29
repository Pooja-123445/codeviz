import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookMarked, Copy, Check, Search, Play } from 'lucide-react';
import { SYNTAX_CATEGORIES } from '../data/javaSyntaxDict';
import { useApp } from '../context/AppContext';

export default function DictionaryPage() {
  const { language, setDraftCode, setDraftQuestion } = useApp();
  const navigate = useNavigate();
  const isTa = language === 'ta';

  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SYNTAX_CATEGORIES;
    return SYNTAX_CATEGORIES.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.titleTa.toLowerCase().includes(q) ||
        c.meaningEn.toLowerCase().includes(q) ||
        c.snippet.toLowerCase().includes(q)
    );
  }, [query]);

  async function handleCopy(item) {
    try {
      await navigator.clipboard.writeText(item.snippet);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  }

  function tryInStudio(item) {
    setDraftQuestion(`Practice: ${item.title}`);
    setDraftCode(
      `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        ${item.snippet.replace(/\n/g, '\n        ')}\n    }\n}`
    );
    navigate('/studio');
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-primary-600">
            <BookMarked className="h-4 w-4" />
            {isTa ? 'Java DSA இலக்கண அகராதி' : 'Java DSA Syntax Dictionary'}
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-ink">
            {isTa
              ? 'எல்லா DSA கருத்துக்களின் அடிப்படை Java Syntax ஒரே இடத்தில்!'
              : 'Quick Java Syntax Reference for Every DSA Concept'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isTa
              ? 'HashMap, Sliding Window, Two Pointers, Stack, Queue, Linked List, Trees & Graphs syntax-ஐ உடனடியாக copy செய்து பயிற்சி செய்யுங்கள்.'
              : 'Copy clean syntax templates for Arrays, Strings, HashMap, Sliding Window, Two Pointers, Stack, Queue, Linked List, Trees & Graphs.'}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isTa ? 'தேடு (எ.கா. HashMap)...' : 'Search (e.g., HashMap, Tree)...'}
            className="w-full rounded-xl border border-ink/15 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary-500"
          />
        </div>
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-soft"
          >
            <div className="flex items-start justify-between gap-2 p-5 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-ink">
                  {isTa ? item.titleTa : item.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {isTa ? item.meaningTa : item.meaningEn}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-1 font-mono text-[10px] font-bold text-indigo-700">
                {item.complexity}
              </span>
            </div>

            <pre className="mx-5 overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-xs leading-5 text-amber-100">
              {item.snippet}
            </pre>

            <div className="mt-auto flex items-center justify-end gap-2 p-4">
              <button
                type="button"
                onClick={() => handleCopy(item)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink/15 bg-canvas px-3 py-1.5 text-xs font-bold text-ink hover:bg-white"
              >
                {copiedId === item.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy Syntax
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => tryInStudio(item)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-primary-700"
              >
                <Play className="h-3 w-3 fill-current" /> Try in Studio
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
