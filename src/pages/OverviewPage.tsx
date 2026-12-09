import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Info,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  DashboardMetrics,
  DemoScenarioId,
  Job,
  JobExecution,
  NavPageId,
  TelemetryPoint,
  WorkerSnapshot,
} from '../types/taskflow';
import { BackendConnectionStatus } from '../services/taskflowApi';
import { JobStatusText, PriorityText, formatDuration, formatTimeShort } from '../components/StatusText';

interface OverviewPageProps {
  metrics: DashboardMetrics;
  jobs: Job[];
  executions: JobExecution[];
  workers: WorkerSnapshot[];
  telemetry: TelemetryPoint[];
  alerts: Array<{ id: string; timestamp: string; level: 'info' | 'warning' | 'error'; message: string; jobId?: string }>;
  connection: BackendConnectionStatus;
  isDark: boolean;
  onNavigate: (page: NavPageId) => void;
  onRunScenario: (scenario: DemoScenarioId) => void;
  onSelectJob: (job: Job) => void;
  onRetryJob: (jobId: string) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  metrics,
  jobs,
  executions,
  workers,
  telemetry,
  alerts,
  connection,
  isDark,
  onNavigate,
  onRunScenario,
  onSelectJob,
  onRetryJob,
}) => {
  const statusDistribution = useMemo(
    () => [
      { name: 'Completed', count: metrics.successfulJobs, fill: '#10B981' },
      { name: 'Running', count: metrics.runningJobs, fill: '#2563EB' },
      { name: 'Queued', count: metrics.pendingJobs, fill: '#06B6D4' },
      { name: 'Scheduled', count: metrics.scheduledJobs, fill: '#6366F1' },
      { name: 'Retrying', count: metrics.retryingJobs, fill: '#D97706' },
      { name: 'Failed', count: metrics.failedJobs, fill: '#DC2626' },
      { name: 'Cancelled', count: metrics.cancelledJobs, fill: '#64748B' },
    ],
    [metrics]
  );

  const executionTimelineData = useMemo(() => {
    return executions
      .filter((e) => e.durationMs !== null)
      .slice(0, 14)
      .reverse()
      .map((e, idx) => ({
        label: `#${idx + 1}`,
        jobName: e.jobName,
        attempt: e.attemptNumber,
        durationMs: e.durationMs ?? 0,
        status: e.status,
        fill: e.status === 'SUCCESS' ? '#2563EB' : e.status === 'FAILED' ? '#DC2626' : '#D97706',
      }));
  }, [executions]);

  const workerChartData = useMemo(
    () =>
      workers.map((w) => ({
        name: w.workerId,
        utilisation: w.utilisationPercent,
        completed: w.jobsCompleted,
        state: w.state,
      })),
    [workers]
  );

  const failedJobs = useMemo(() => jobs.filter((j) => j.status === 'FAILED').slice(0, 5), [jobs]);
  const recentJobs = useMemo(() => jobs.slice(0, 6), [jobs]);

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
  const tooltipLabelStyle = { color: isDark ? '#38BDF8' : '#0F172A', fontWeight: 600, marginBottom: '2px' };

  const kpis = [
    { label: 'Total Jobs', value: metrics.totalJobs.toString(), sub: `${metrics.totalExecutions} total attempts` },
    { label: 'Successful', value: metrics.successfulJobs.toString(), sub: `${metrics.successRate}% terminal rate`, accent: 'text-emerald-700 dark:text-emerald-400' },
    { label: 'Running', value: metrics.runningJobs.toString(), sub: `Active on worker pool`, accent: 'text-blue-700 dark:text-cyan-400' },
    { label: 'Pending Queue', value: metrics.pendingJobs.toString(), sub: `${metrics.scheduledJobs} scheduled later` },
    { label: 'Retrying', value: metrics.retryingJobs.toString(), sub: 'Awaiting backoff window', accent: metrics.retryingJobs > 0 ? 'text-amber-700 dark:text-amber-400' : undefined },
    { label: 'Failed', value: metrics.failedJobs.toString(), sub: 'Retries exhausted', accent: metrics.failedJobs > 0 ? 'text-red-700 dark:text-red-400' : undefined },
    { label: 'Success Rate', value: `${metrics.successRate}%`, sub: 'Completed / terminal' },
    { label: 'Avg Duration', value: formatDuration(metrics.averageExecutionTimeMs), sub: 'Across finished runs' },
    {
      label: 'Active Workers',
      value: `${metrics.activeWorkerThreads} / ${metrics.maxWorkerThreads}`,
      sub: `${metrics.workerUtilisationPercent}% instant pool load`,
      accent: 'text-blue-700 dark:text-cyan-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Mode & Synthetic Data Notice */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-5 py-3.5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-blue-600 dark:text-cyan-400 mt-0.5 shrink-0" />
          <div className="text-xs leading-relaxed">
            <span className="font-semibold text-slate-900 dark:text-white">
              {connection.mode === 'LIVE_JAVA_BACKEND'
                ? 'Connected to Live Java Spring Boot Engine'
                : 'Frontend Demonstration Mode (Synthetic Workloads)'}
            </span>
            <span className="text-slate-400 mx-2" aria-hidden="true">·</span>
            <span className="text-slate-600 dark:text-slate-300">
              All metrics and charts below are dynamically calculated from live engine state. Complete Java 21 / Spring Boot 3.x source code, JPA entities, JUnit tests, and Dockerfiles are included in the repository.
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('create-job')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Job
          </button>
          <button
            type="button"
            onClick={() => onNavigate('about-project')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-blue-700 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap cursor-pointer"
          >
            Architecture
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Scenario Strip */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {[
          {
            id: 'ecommerce-orders' as DemoScenarioId,
            title: 'Scenario 1: E-Commerce Orders',
            desc: '6 mixed-priority jobs proving CRITICAL preemption & FIFO ordering.',
          },
          {
            id: 'payment-recovery' as DemoScenarioId,
            title: 'Scenario 2: Payment Failure Recovery',
            desc: 'Controlled transient 503 faults, exponential backoff & auto-recovery.',
          },
          {
            id: 'batch-processing' as DemoScenarioId,
            title: 'Scenario 3: Batch Data Processing',
            desc: '10 concurrent partitions saturating the bounded worker pool.',
          },
        ].map((item) => (
          <div
            key={item.id}
            className="p-4 rounded-xl bg-white dark:bg-[#0D172B] border border-slate-200 dark:border-slate-800/90 flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <div className="text-sm font-display font-semibold text-slate-900 dark:text-white truncate">
                {item.title}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                {item.desc}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onRunScenario(item.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Run
            </button>
          </div>
        ))}
      </div>

      {/* Dynamically Calculated KPI Grid (9 Metrics — balanced 3x3 on desktop, clean 2-col on mobile) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-slate-200 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-800/90 rounded-xl overflow-hidden">
        {kpis.map((kpi, index) => (
          <div
            key={kpi.label}
            className={`bg-white dark:bg-[#0D172B] px-4 py-3.5 flex flex-col justify-between min-w-0 ${
              index === kpis.length - 1 ? 'col-span-2 sm:col-span-1' : ''
            }`}
          >
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {kpi.label}
            </span>
            <div
              className={`font-display text-2xl font-bold tabular-nums mt-1.5 ${
                kpi.accent ?? 'text-slate-900 dark:text-white'
              }`}
            >
              {kpi.value}
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {kpi.sub}
            </span>
          </div>
        ))}
      </div>

      {/* Primary Charts Row: Execution Timeline & Status Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 p-5 rounded-xl bg-white dark:bg-[#0D172B] border border-slate-200 dark:border-slate-800/90 min-w-0">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Execution Duration Timeline
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Measured duration (ms) of the latest 14 completed execution attempts
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('execution-history')}
              className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Full history
            </button>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={executionTimelineData} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} unit="ms" />
                <Tooltip
                  cursor={{ fill: cursorFill }}
                  contentStyle={tooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                  formatter={(value: unknown) => [`${value} ms`, 'Duration']}
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload;
                    return row ? `${row.jobName} (Attempt #${row.attempt})` : '';
                  }}
                />
                <Bar dataKey="durationMs" radius={[4, 4, 0, 0]} maxBarSize={32}>
                  {executionTimelineData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="p-5 rounded-xl bg-white dark:bg-[#0D172B] border border-slate-200 dark:border-slate-800/90 min-w-0">
          <div className="mb-4">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Job Status Distribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current count across all lifecycle states
            </p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={statusDistribution}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 6, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={72} tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: cursorFill }}
                  contentStyle={tooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={18}>
                  {statusDistribution.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Secondary Charts Row: Queue Depth & Worker Utilisation */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="p-5 rounded-xl bg-white dark:bg-[#0D172B] border border-slate-200 dark:border-slate-800/90 min-w-0">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Queue Depth & Active Concurrency
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live sampling of pending/retrying queue depth vs running jobs
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('job-queue')}
              className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Inspect queue
            </button>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={telemetry} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 10, fill: tickColor }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                />
                <Area
                  type="monotone"
                  dataKey="queueDepth"
                  name="Queued / Retrying"
                  stroke="#06B6D4"
                  fill="#06B6D4"
                  fillOpacity={0.14}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="runningCount"
                  name="Running Jobs"
                  stroke="#3B82F6"
                  fill="#3B82F6"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="p-5 rounded-xl bg-white dark:bg-[#0D172B] border border-slate-200 dark:border-slate-800/90 min-w-0">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Worker Thread Pool Utilisation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cumulative active busy ratio across bounded worker threads
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('worker-monitoring')}
              className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Worker pool
            </button>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workerChartData} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: cursorFill }}
                  contentStyle={tooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                  formatter={(value: unknown) => [`${value}%`, 'Utilisation']}
                />
                <Bar dataKey="utilisation" radius={[4, 4, 0, 0]} maxBarSize={42}>
                  {workerChartData.map((w, idx) => (
                    <Cell key={idx} fill={w.state === 'BUSY' ? '#06B6D4' : '#2563EB'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Bottom Row: Recent Activity & Failure Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 rounded-xl bg-white dark:bg-[#0D172B] border border-slate-200 dark:border-slate-800/90 overflow-hidden min-w-0">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Recent Jobs
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('job-queue')}
              className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              View all {metrics.totalJobs}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">Job</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Retries</th>
                  <th className="py-2.5 px-5 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {recentJobs.map((job) => (
                  <tr
                    key={job.id}
                    onClick={() => onSelectJob(job)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-5">
                      <div className="font-medium text-slate-900 dark:text-white truncate max-w-[260px]">
                        {job.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {job.id} · {formatTimeShort(job.createdAt)}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <PriorityText priority={job.priority} />
                    </td>
                    <td className="py-3 px-3">
                      <JobStatusText status={job.status} />
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {job.retryCount}/{job.maxRetries}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {formatDuration(job.executionDurationMs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Failure Alerts & Engine Events
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('failed-jobs')}
              className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              Failed ({metrics.failedJobs})
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 flex-1 overflow-y-auto max-h-[340px]">
            {failedJobs.map((job) => (
              <div key={job.id} className="px-5 py-3.5 space-y-1.5 bg-red-50/40 dark:bg-red-950/20">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectJob(job)}
                    className="text-xs font-semibold text-red-800 dark:text-red-300 text-left hover:underline cursor-pointer"
                  >
                    {job.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRetryJob(job.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Retry
                  </button>
                </div>
                <p className="text-[11px] font-mono text-red-700/90 dark:text-red-300/80 line-clamp-2">
                  {job.lastError ?? 'Execution failed after exhausting retries'}
                </p>
              </div>
            ))}
            {alerts.slice(0, 6).map((evt) => (
              <div key={evt.id} className="px-5 py-3 text-xs space-y-0.5">
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span
                    className={
                      evt.level === 'error'
                        ? 'text-red-600 dark:text-red-400 font-medium'
                        : evt.level === 'warning'
                        ? 'text-amber-600 dark:text-amber-400 font-medium'
                        : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    {evt.level === 'error' ? 'Error' : evt.level === 'warning' ? 'Backoff / Event' : 'Engine'}
                  </span>
                  <span>{formatTimeShort(evt.timestamp)}</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-snug">{evt.message}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
