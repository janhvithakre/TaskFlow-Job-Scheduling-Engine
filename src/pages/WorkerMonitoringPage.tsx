import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Cpu, Play, Power, RefreshCw } from 'lucide-react';
import { DemoScenarioId, Job, WorkerSnapshot } from '../types/taskflow';
import { PriorityText, formatDuration, formatTimeShort } from '../components/StatusText';

interface WorkerMonitoringPageProps {
  workers: WorkerSnapshot[];
  maxWorkers: number;
  jobs: Job[];
  isDark: boolean;
  liveMode: boolean;
  onChangeMaxWorkers: (count: number) => void;
  onSimulateRestart: () => number;
  onRunBatchDemo: (scenario: DemoScenarioId) => void;
  onSelectJob: (job: Job) => void;
}

export const WorkerMonitoringPage: React.FC<WorkerMonitoringPageProps> = ({
  workers,
  maxWorkers,
  jobs,
  isDark,
  liveMode,
  onChangeMaxWorkers,
  onSimulateRestart,
  onRunBatchDemo,
  onSelectJob,
}) => {
  const [restartNote, setRestartNote] = useState<string | null>(null);

  const busyCount = workers.filter((w) => w.state === 'BUSY').length;
  const totalProcessed = workers.reduce((sum, w) => sum + w.jobsCompleted + w.jobsFailed, 0);
  const avgUtil =
    workers.length > 0
      ? Math.round(workers.reduce((sum, w) => sum + w.utilisationPercent, 0) / workers.length)
      : 0;

  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';

  const handleSimulateRestart = () => {
    const recovered = onSimulateRestart();
    setRestartNote(
      recovered > 0
        ? `Recovered ${recovered} interrupted RUNNING job(s) back into QUEUED state on simulated JVM boot (at-least-once semantics).`
        : 'Startup recovery scan completed: 0 interrupted RUNNING jobs found. Launch Batch Demo first to interrupt active workers.'
    );
  };

  return (
    <div className="space-y-6">
      {/* Pool Controls Bar */}
      <div className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Bounded ExecutorService Worker Pool
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Enforces strict thread concurrency caps, duplicate in-flight job prevention, and graceful shutdown interruption handling.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!liveMode && (
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <label htmlFor="pool-size" className="text-slate-600 dark:text-slate-400 whitespace-nowrap">
                Demo Pool Size:
              </label>
              <input
                id="pool-size"
                type="range"
                min={1}
                max={8}
                value={maxWorkers}
                onChange={(e) => onChangeMaxWorkers(Number(e.target.value))}
                className="w-24 accent-blue-600"
              />
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white w-14 text-right">
                {maxWorkers} {maxWorkers === 1 ? 'thread' : 'threads'}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => onRunBatchDemo('batch-processing')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Saturate Pool (10 Jobs)
          </button>

          {!liveMode && (
            <button
              type="button"
              onClick={handleSimulateRestart}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Power className="w-3.5 h-3.5" />
              Simulate Restart Recovery
            </button>
          )}
        </div>
      </div>

      {restartNote && (
        <div className="px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-4">
          <span>{restartNote}</span>
          <button
            type="button"
            onClick={() => setRestartNote(null)}
            className="text-xs font-medium underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="bg-white dark:bg-[#0F172A] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active / Configured Threads</div>
          <div className="font-display text-2xl font-bold tabular-nums text-blue-700 dark:text-cyan-400 mt-1.5">
            {busyCount} / {workers.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0F172A] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Idle Capacity</div>
          <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
            {Math.max(0, workers.length - busyCount)}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0F172A] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Mean Thread Utilisation</div>
          <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
            {avgUtil}%
          </div>
        </div>
        <div className="bg-white dark:bg-[#0F172A] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Attempts Executed (Session)</div>
          <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
            {totalProcessed}
          </div>
        </div>
      </div>

      {/* Worker Cards & Utilisation Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Worker Thread Roster
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Single-Instance Bounded Pool
            </span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {workers.map((w) => {
              const activeJob = w.currentJobId ? jobs.find((j) => j.id === w.currentJobId) : null;
              return (
                <div
                  key={w.workerId}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2.5 text-xs">
                      <Cpu className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {w.threadName}
                      </span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span
                        className={
                          w.state === 'BUSY'
                            ? 'font-medium text-blue-700 dark:text-cyan-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {w.state === 'BUSY' ? 'Executing' : 'Idle'}
                      </span>
                    </div>

                    {w.state === 'BUSY' && w.currentJobName ? (
                      <div className="text-xs text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-2 pl-6">
                        <button
                          type="button"
                          onClick={() => activeJob && onSelectJob(activeJob)}
                          className="font-medium hover:text-blue-600 dark:hover:text-cyan-400 hover:underline text-left cursor-pointer"
                        >
                          {w.currentJobName}
                        </button>
                        {w.currentJobPriority && <PriorityText priority={w.currentJobPriority} />}
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          since {formatTimeShort(w.currentJobStartedAt)}
                        </span>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 dark:text-slate-400 pl-6">
                        Waiting on PriorityBlockingQueue.take()
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-5 text-xs font-mono tabular-nums pl-6 sm:pl-0 shrink-0">
                    <div className="text-right">
                      <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Completed</div>
                      <div className="font-semibold text-slate-900 dark:text-white">{w.jobsCompleted}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Busy Time</div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {formatDuration(w.totalBusyTimeMs)}
                      </div>
                    </div>
                    <div className="text-right w-14">
                      <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Load</div>
                      <div className="font-semibold text-blue-700 dark:text-cyan-400">
                        {w.utilisationPercent}%
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-5">
          <div className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-1">
              Jobs Completed per Worker
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Work distribution across active pool threads
            </p>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workers} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="workerId" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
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
                  />
                  <Bar dataKey="jobsCompleted" name="Completed" radius={[4, 4, 0, 0]} maxBarSize={36}>
                    {workers.map((w, idx) => (
                      <Cell key={idx} fill={w.state === 'BUSY' ? '#06B6D4' : '#2563EB'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white">
              <RefreshCw className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
              <h3 className="font-display text-sm font-semibold">Restart Recovery Semantics</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              On startup (<code className="font-mono">ApplicationReadyEvent</code>), the Java engine queries persistent storage for any jobs left in <code className="font-mono">RUNNING</code> or <code className="font-mono">QUEUED</code> states and re-enqueues them. Because a crash can occur after side effects but before DB commit, TaskFlow guarantees <strong>at-least-once execution</strong> within a single instance—not distributed exactly-once semantics.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
