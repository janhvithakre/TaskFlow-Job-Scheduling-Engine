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
import { Gauge, Loader2, Play } from 'lucide-react';
import {
  BenchmarkRunResult,
  JOB_TYPE_METADATA,
  Job,
  JobExecution,
  JobType,
} from '../types/taskflow';
import { runSyntheticBenchmark } from '../engine/demoExecutionEngine';

interface PerformanceAnalyticsPageProps {
  jobs: Job[];
  executions: JobExecution[];
  isDark: boolean;
}

export const PerformanceAnalyticsPage: React.FC<PerformanceAnalyticsPageProps> = ({
  jobs,
  executions,
  isDark,
}) => {
  const [jobCount, setJobCount] = useState(12);
  const [workerCount, setWorkerCount] = useState(4);
  const [workloadMs, setWorkloadMs] = useState(120);
  const [running, setRunning] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [results, setResults] = useState<BenchmarkRunResult[]>([]);

  const latestResult = results[0] ?? null;

  const durationByType = useMemo(() => {
    const types = Object.keys(JOB_TYPE_METADATA) as JobType[];
    return types.map((type) => {
      const matching = executions.filter((e) => e.jobType === type && e.durationMs !== null);
      const avgMs =
        matching.length > 0
          ? Math.round(matching.reduce((sum, e) => sum + (e.durationMs ?? 0), 0) / matching.length)
          : 0;
      return {
        type: JOB_TYPE_METADATA[type].shortLabel,
        avgMs,
        runs: matching.length,
      };
    });
  }, [executions]);

  const outcomesByPriority = useMemo(() => {
    const priorities = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const;
    return priorities.map((p) => {
      const subset = jobs.filter((j) => j.priority === p);
      return {
        priority: p.charAt(0) + p.slice(1).toLowerCase(),
        completed: subset.filter((j) => j.status === 'COMPLETED').length,
        failed: subset.filter((j) => j.status === 'FAILED').length,
        active: subset.filter((j) => ['RUNNING', 'QUEUED', 'RETRYING', 'SCHEDULED'].includes(j.status)).length,
      };
    });
  }, [jobs]);

  const handleRunBenchmark = async () => {
    setRunning(true);
    setProgressText('Starting Phase 1: Sequential execution...');
    try {
      const res = await runSyntheticBenchmark(
        jobCount,
        workloadMs,
        workerCount,
        (phase, completed, total) => {
          setProgressText(
            phase === 'sequential'
              ? `Phase 1 (Sequential 1 worker): ${completed}/${total} tasks measured...`
              : `Phase 2 (Concurrent ${workerCount} workers): ${completed}/${total} tasks measured...`
          );
        }
      );
      setResults((prev) => [res, ...prev].slice(0, 6));
    } finally {
      setRunning(false);
      setProgressText('');
    }
  };

  const gridStroke = isDark ? '#1E2D4A' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const cursorFill = isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(37, 99, 235, 0.06)';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0B1528' : '#FFFFFF',
    borderColor: isDark ? '#1E3A5F' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#F1F5F9' : '#0F172A',
  };
  const tooltipItemStyle = { color: isDark ? '#E2E8F0' : '#1E293B' };
  const tooltipLabelStyle = { color: isDark ? '#38BDF8' : '#0F172A', fontWeight: 600 };

  return (
    <div className="space-y-6">
      {/* Interactive Reproducible Benchmark Suite */}
      <section className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Reproducible Sequential vs. Concurrent Benchmark
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Measures real wall-clock execution time using <code className="font-mono">performance.now()</code> over identical deterministic synthetic workloads. No pre-baked or fabricated speedups.
            </p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={handleRunBenchmark}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Running Benchmark...' : 'Run Live Benchmark'}
          </button>
        </div>

        {/* Parameters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label htmlFor="bench-jobs" className="block text-slate-600 dark:text-slate-400 mb-1">
              Synthetic Task Count ({jobCount})
            </label>
            <input
              id="bench-jobs"
              type="range"
              min={8}
              max={24}
              step={4}
              disabled={running}
              value={jobCount}
              onChange={(e) => setJobCount(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
          <div>
            <label htmlFor="bench-workers" className="block text-slate-600 dark:text-slate-400 mb-1">
              Concurrent Pool Size ({workerCount} workers)
            </label>
            <input
              id="bench-workers"
              type="range"
              min={2}
              max={8}
              step={1}
              disabled={running}
              value={workerCount}
              onChange={(e) => setWorkerCount(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
          <div>
            <label htmlFor="bench-dur" className="block text-slate-600 dark:text-slate-400 mb-1">
              Base Task Duration ({workloadMs} ms)
            </label>
            <input
              id="bench-dur"
              type="range"
              min={60}
              max={200}
              step={20}
              disabled={running}
              value={workloadMs}
              onChange={(e) => setWorkloadMs(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
        </div>

        {running && (
          <div className="px-4 py-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 text-xs font-mono text-blue-800 dark:text-cyan-300">
            {progressText}
          </div>
        )}

        {!latestResult && !running ? (
          <div className="py-10 text-center space-y-2 border-t border-slate-200 dark:border-slate-800">
            <Gauge className="w-7 h-7 text-slate-400 mx-auto" />
            <div className="text-sm font-medium text-slate-900 dark:text-white">
              No benchmark measured in this session yet
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              Click <strong>Run Live Benchmark</strong> above to execute real sequential and concurrent phases right now, or run the Java JVM harness via{' '}
              <code className="font-mono">mvn test-compile exec:java</code> in <code className="font-mono">/backend</code>.
            </p>
          </div>
        ) : latestResult ? (
          <div className="space-y-5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="bg-white dark:bg-[#0F172A] p-3.5">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Sequential Total</div>
                <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                  {latestResult.sequentialTotalMs} ms
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {latestResult.sequentialThroughput} jobs/s
                </div>
              </div>
              <div className="bg-white dark:bg-[#0F172A] p-3.5">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Concurrent ({latestResult.workerCount}w)
                </div>
                <div className="font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-cyan-400 mt-1">
                  {latestResult.concurrentTotalMs} ms
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {latestResult.concurrentThroughput} jobs/s
                </div>
              </div>
              <div className="bg-white dark:bg-[#0F172A] p-3.5">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Measured Speedup</div>
                <div className="font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                  {latestResult.speedupFactor}×
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Wall-clock ratio</div>
              </div>
              <div className="bg-white dark:bg-[#0F172A] p-3.5">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Avg Task Duration</div>
                <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                  {latestResult.concurrentAvgDurationMs} ms
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Seq: {latestResult.sequentialAvgDurationMs} ms
                </div>
              </div>
              <div className="bg-white dark:bg-[#0F172A] p-3.5">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Worker Utilisation</div>
                <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                  {latestResult.concurrentWorkerUtilisation}%
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Concurrent phase</div>
              </div>
            </div>

            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Measured Environment: {latestResult.environment}
            </div>
          </div>
        ) : null}
      </section>

      {/* Live Engine Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
          <div className="mb-4">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Average Execution Duration by Job Type
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Computed dynamically from recorded execution attempts
            </p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={durationByType} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="type" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <YAxis unit="ms" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: cursorFill }}
                  contentStyle={tooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                  formatter={(value: unknown) => [`${value} ms`, 'Avg Duration']}
                />
                <Bar dataKey="avgMs" fill="#06B6D4" radius={[4, 4, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="p-5 rounded-xl bg-white dark:bg-[#0D172B] border border-slate-200 dark:border-slate-800/90">
          <div className="mb-4">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Job Outcomes by Priority Level
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Completed vs Failed vs Active across priority tiers
            </p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outcomesByPriority} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="priority" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: cursorFill }}
                  contentStyle={tooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                />
                <Bar dataKey="completed" name="Completed" fill="#10B981" radius={[3, 3, 0, 0]} maxBarSize={24} />
                <Bar dataKey="active" name="Active / Queued" fill="#2563EB" radius={[3, 3, 0, 0]} maxBarSize={24} />
                <Bar dataKey="failed" name="Failed" fill="#DC2626" radius={[3, 3, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
};
