import React, { useEffect, useRef, useState } from 'react';
import { Table2, ChevronDown, ChevronUp } from 'lucide-react';

function formatMemoryCompact(variables = {}) {
  const entries = Object.entries(variables);
  if (entries.length === 0) return '—';
  return entries
    .map(([k, v]) => {
      if (Array.isArray(v)) {
        const preview = v.length > 5 ? `${v.slice(0, 5).join(',')}…` : v.join(',');
        return `${k}=[${preview}]`;
      }
      return `${k}=${String(v)}`;
    })
    .join(' · ');
}

/**
 * Continuous auto-updating Dry Run panel placed in the classroom corner.
 * Appends and highlights each executed step automatically as the lesson runs.
 */
export default function LiveDryRunCorner({
  steps = [],
  stepIndex = 0,
  onSelectStep,
  language = 'en',
  maxHeightClass = 'max-h-[210px]',
}) {
  const [collapsed, setCollapsed] = useState(false);
  const activeRowRef = useRef(null);
  const isTa = language === 'ta';

  const executedSteps = steps.slice(0, Math.min(steps.length, stepIndex + 1));

  useEffect(() => {
    if (collapsed) return;
    const el = activeRowRef.current;
    if (el && el.scrollIntoView) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [stepIndex, collapsed]);

  if (steps.length === 0) return null;

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-emerald-400/35 bg-slate-950/90 text-slate-100 shadow-lg">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex items-center justify-between gap-2 border-b border-white/10 bg-emerald-950/45 px-3 py-2 text-left transition hover:bg-emerald-950/70"
      >
        <div className="flex items-center gap-2">
          <Table2 className="h-3.5 w-3.5 text-emerald-300" />
          <span className="font-mono text-[11px] font-extrabold uppercase tracking-wider text-emerald-200">
            {isTa ? 'நேரடி Dry Run (தானியங்கி)' : 'Live Dry Run (Auto)'}
          </span>
          <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
            {executedSteps.length}/{steps.length}
          </span>
        </div>
        {collapsed ? (
          <ChevronUp className="h-3.5 w-3.5 text-slate-300" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-slate-300" />
        )}
      </button>

      {!collapsed && (
        <div className={`${maxHeightClass} overflow-auto`}>
          <table className="w-full border-collapse text-left font-mono text-[10.5px]">
            <thead className="sticky top-0 z-10 bg-slate-900 text-[9.5px] font-extrabold uppercase text-slate-400">
              <tr>
                <th className="border-b border-white/10 px-2 py-1.5"># / L</th>
                <th className="border-b border-white/10 px-2 py-1.5">Line Action</th>
                <th className="border-b border-white/10 px-2 py-1.5">Memory</th>
                <th className="border-b border-white/10 px-2 py-1.5">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {executedSteps.map((st, idx) => {
                const isActive = idx === stepIndex;
                return (
                  <tr
                    key={st.step}
                    ref={isActive ? activeRowRef : null}
                    onClick={() => onSelectStep?.(idx, st.line)}
                    className={`cursor-pointer transition ${
                      isActive
                        ? 'bg-amber-400/20 text-yellow-100 ring-1 ring-inset ring-amber-400/60'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <td className="whitespace-nowrap px-2 py-1.5 font-bold text-emerald-300">
                      #{st.step} <span className="text-slate-400">L{st.line}</span>
                    </td>
                    <td className="max-w-[140px] truncate px-2 py-1.5 text-white" title={st.expression}>
                      {st.expression}
                    </td>
                    <td
                      className="max-w-[155px] truncate px-2 py-1.5 text-sky-200"
                      title={formatMemoryCompact(st.variables)}
                    >
                      {formatMemoryCompact(st.variables)}
                    </td>
                    <td
                      className="max-w-[120px] truncate px-2 py-1.5 font-semibold text-amber-300"
                      title={st.evaluatedResult || ''}
                    >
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
  );
}
