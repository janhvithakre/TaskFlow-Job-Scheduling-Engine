import React from 'react';
import { CheckCircle2, Eye, Play, RotateCcw } from 'lucide-react';
import { DemoScenarioId, JOB_TYPE_METADATA, Job } from '../types/taskflow';
import { JobStatusText, PriorityText, formatDuration, formatTimeShort } from '../components/StatusText';

interface FailedJobsPageProps {
  jobs: Job[];
  onRetryJob: (jobId: string) => void;
  onRetryAllFailed: () => void;
  onSelectJob: (job: Job) => void;
  onRunFailureDemo: (scenario: DemoScenarioId) => void;
}

export const FailedJobsPage: React.FC<FailedJobsPageProps> = ({
  jobs,
  onRetryJob,
  onRetryAllFailed,
  onSelectJob,
  onRunFailureDemo,
}) => {
  const failedJobs = jobs.filter((j) => j.status === 'FAILED');
  const cancelledJobs = jobs.filter((j) => j.status === 'CANCELLED');

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Failed Jobs & Manual Recovery Triage
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Jobs enter <span className="font-mono">FAILED</span> after exhausting automatic exponential backoff retries. Operators can inspect attempt traces and trigger manual re-queueing.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onRunFailureDemo('payment-recovery')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Trigger Failure Scenario
          </button>
          {failedJobs.length > 0 && (
            <button
              type="button"
              onClick={onRetryAllFailed}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry All Failed ({failedJobs.length})
            </button>
          )}
        </div>
      </div>

      {/* Failed Jobs List */}
      <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
        {failedJobs.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <div className="text-sm font-medium text-slate-900 dark:text-white">
              Zero permanently failed jobs
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              All jobs have either succeeded or are actively retrying via exponential backoff. Run Scenario 2 to observe controlled transient failure recovery and retry exhaustion.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {failedJobs.map((job) => (
              <div
                key={job.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono">{job.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{JOB_TYPE_METADATA[job.jobType].label}</span>
                    <span aria-hidden="true">·</span>
                    <PriorityText priority={job.priority} />
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Attempts: {job.retryCount + 1} (max retries {job.maxRetries})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Failed at {formatTimeShort(job.completedAt)}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {job.name}
                  </h3>
                  <p className="text-xs font-mono text-red-700 dark:text-red-400 break-words">
                    {job.lastError ?? 'Unknown execution exception'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectJob(job)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Inspect Attempts
                  </button>
                  <button
                    type="button"
                    onClick={() => onRetryJob(job.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Manual Retry
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Cancelled Jobs Section (if any) */}
      {cancelledJobs.length > 0 && (
        <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Cancelled Jobs ({cancelledJobs.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {cancelledJobs.map((job) => (
              <div key={job.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-white truncate">{job.name}</div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {job.id} · Last duration {formatDuration(job.executionDurationMs)}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <JobStatusText status={job.status} />
                  <button
                    type="button"
                    onClick={() => onRetryJob(job.id)}
                    className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Re-queue
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
