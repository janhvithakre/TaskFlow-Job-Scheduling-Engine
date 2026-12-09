import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Save } from 'lucide-react';
import { RetryPolicy } from '../types/taskflow';
import { calculateBackoffDelayMs } from '../engine/demoExecutionEngine';

interface RetryPoliciesPageProps {
  policies: RetryPolicy[];
  isDark: boolean;
  onUpdatePolicy: (policy: RetryPolicy) => Promise<void>;
}

export const RetryPoliciesPage: React.FC<RetryPoliciesPageProps> = ({
  policies,
  isDark,
  onUpdatePolicy,
}) => {
  const [selectedId, setSelectedId] = useState<string>(policies[0]?.id ?? 'policy-default');
  const activePolicy = policies.find((p) => p.id === selectedId) ?? policies[0];

  const [draft, setDraft] = useState<RetryPolicy>(activePolicy);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const selectPolicy = (policy: RetryPolicy) => {
    setSelectedId(policy.id);
    setDraft({ ...policy });
    setSavedNotice(false);
  };

  const chartData = useMemo(() => {
    const rows: Array<{ attempt: string; delayMs: number; capped: boolean }> = [];
    const attempts = Math.max(1, draft.maxRetries);
    for (let i = 1; i <= attempts; i++) {
      const raw = Math.round(draft.baseDelayMs * Math.pow(draft.backoffMultiplier, i - 1));
      const delayMs = calculateBackoffDelayMs(
        i,
        draft.baseDelayMs,
        draft.backoffMultiplier,
        draft.maxDelayMs
      );
      rows.push({
        attempt: `Retry #${i}`,
        delayMs: draft.maxRetries === 0 ? 0 : delayMs,
        capped: raw > draft.maxDelayMs,
      });
    }
    return rows;
  }, [draft]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    try {
      await onUpdatePolicy(draft);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (error) {
      setSavedNotice(false);
      setSaveError(error instanceof Error ? error.message : 'Unable to save retry policy.');
    }
  };

  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Policy Catalog */}
      <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Configured Retry Policies
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Persisted <code className="font-mono">RetryPolicy</code> entities
          </p>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {policies.map((p) => {
            const isSelected = p.id === selectedId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPolicy(p)}
                className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-blue-50/70 dark:bg-blue-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {p.name}
                  </span>
                  {p.defaultPolicy && (
                    <span className="text-[11px] font-medium text-blue-700 dark:text-cyan-400">
                      Default
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  {p.description}
                </p>
                <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-2">
                  Max {p.maxRetries} · Base {p.baseDelayMs}ms · ×{p.backoffMultiplier} · Cap {p.maxDelayMs}ms
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editor & Exponential Curve Visualizer */}
      <div className="lg:col-span-2 space-y-6">
        <form
          onSubmit={handleSave}
          className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-5"
        >
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {draft.name}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {draft.description}
              </p>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              {savedNotice ? 'Policy Saved' : 'Save Policy'}
            </button>
          </div>

          {saveError && (
            <div role="alert" className="text-xs text-red-700 dark:text-red-300">
              {saveError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="rp-max" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                Max Retries
              </label>
              <input
                id="rp-max"
                type="number"
                min={0}
                max={10}
                value={draft.maxRetries}
                onChange={(e) => setDraft({ ...draft, maxRetries: Math.max(0, Math.min(10, Number(e.target.value))) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="rp-base" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                Base Delay (ms)
              </label>
              <input
                id="rp-base"
                type="number"
                min={100}
                max={30000}
                step={100}
                value={draft.baseDelayMs}
                onChange={(e) => setDraft({ ...draft, baseDelayMs: Math.max(100, Number(e.target.value)) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="rp-mult" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                Multiplier
              </label>
              <input
                id="rp-mult"
                type="number"
                min={1}
                max={5}
                step={0.5}
                value={draft.backoffMultiplier}
                onChange={(e) => setDraft({ ...draft, backoffMultiplier: Math.max(1, Number(e.target.value)) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="rp-cap" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                Max Delay Cap (ms)
              </label>
              <input
                id="rp-cap"
                type="number"
                min={500}
                max={120000}
                step={500}
                value={draft.maxDelayMs}
                onChange={(e) => setDraft({ ...draft, maxDelayMs: Math.max(500, Number(e.target.value)) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.defaultPolicy}
              onChange={(e) => setDraft({ ...draft, defaultPolicy: e.target.checked })}
              className="rounded accent-blue-600"
            />
            Use as default policy when creating new jobs
          </label>
        </form>

        {/* Backoff Curve Chart */}
        <div className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
          <div className="mb-4">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Exponential Backoff Curve (Capped)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Wait interval in milliseconds before each subsequent retry attempt
            </p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="attempt" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} unit="ms" />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(37, 99, 235, 0.06)' }}
                  contentStyle={{
                    backgroundColor: isDark ? '#0B1528' : '#FFFFFF',
                    borderColor: isDark ? '#1E3A5F' : '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: isDark ? '#F1F5F9' : '#0F172A',
                  }}
                  itemStyle={{ color: isDark ? '#E2E8F0' : '#1E293B' }}
                  labelStyle={{ color: isDark ? '#38BDF8' : '#0F172A', fontWeight: 600 }}
                  formatter={(value: unknown) => [`${value} ms`, 'Backoff Delay']}
                />
                <Bar dataKey="delayMs" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
