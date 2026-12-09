import React, { useEffect } from 'react';
import { Ban, RotateCcw, X } from 'lucide-react';
import { JOB_TYPE_METADATA, Job, JobExecution } from '../types/taskflow';
import {
  ExecutionStatusText,
  JobStatusText,
  PriorityText,
  formatDuration,
  formatTimeShort,
} from './StatusText';

interface JobDetailDrawerProps {
  job: Job | null;
  executions: JobExecution[];
  onClose: () => void;
  onCancel: (jobId: string) => void;
  onRetry: (jobId: string) => void;
}

export const JobDetailDrawer: React.FC<JobDetailDrawerProps> = ({
  job,
  executions,
  onClose,
  onCancel,
  onRetry,
}) => {
  useEffect(() => {
    if (!job) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [job, onClose]);

  if (!job) return null;

  const canCancel = ['SCHEDULED', 'QUEUED', 'RETRYING'].includes(job.status);
  const canRetry = job.status === 'FAILED' || job.status === 'CANCELLED';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Job details for ${job.name}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#0B1528] h-full border-l border-slate-200 dark:border-slate-800/90 flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mb-1">
              <span>{job.id}</span>
              <span aria-hidden="true">·</span>
              <span>Seq #{job.sequenceNumber}</span>
              {job.scenarioTag && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans truncate">{job.scenarioTag}</span>
                </>
              )}
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white leading-snug">
              {job.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Close job inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {job.description}
          </p>

          {/* Action bar */}
          {(canCancel || canRetry) && (
            <div className="flex items-center gap-3">
              {canRetry && (
                <button
                  type="button"
                  onClick={() => onRetry(job.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Manual Retry
                </button>
              )}
              {canCancel && (
                <button
                  type="button"
                  onClick={() => onCancel(job.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Ban className="w-3.5 h-3.5" />
                  Cancel Job
                </button>
              )}
            </div>
          )}

          {/* Metadata table */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
              Configuration & Runtime State
            </h3>
            <dl className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Status</dt>
                <dd className="mt-0.5">
                  <JobStatusText status={job.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Priority</dt>
                <dd className="mt-0.5">
                  <PriorityText priority={job.priority} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Job Type</dt>
                <dd className="mt-0.5 text-xs font-medium text-slate-900 dark:text-slate-100">
                  {JOB_TYPE_METADATA[job.jobType].label}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Assigned Worker</dt>
                <dd className="mt-0.5 text-xs font-mono text-slate-900 dark:text-slate-100">
                  {job.assignedWorker ?? 'Unassigned'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Retries</dt>
                <dd className="mt-0.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {job.retryCount} / {job.maxRetries}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Backoff / Timeout</dt>
                <dd className="mt-0.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {job.retryDelayMs}ms (×{job.backoffMultiplier}) · {job.timeoutMs}ms max
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Created / Scheduled</dt>
                <dd className="mt-0.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatTimeShort(job.createdAt)} / {formatTimeShort(job.scheduledAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Last Duration</dt>
                <dd className="mt-0.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatDuration(job.executionDurationMs)}
                </dd>
              </div>
            </dl>
          </div>

          {job.lastError && (
            <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60">
              <div className="text-xs font-semibold text-red-800 dark:text-red-300 mb-1">
                Last Recorded Error
              </div>
              <p className="text-xs font-mono text-red-700 dark:text-red-300/90 break-words">
                {job.lastError}
              </p>
            </div>
          )}

          {/* Execution Attempt History */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Execution Attempt History
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {executions.length} attempt{executions.length === 1 ? '' : 's'}
              </span>
            </div>

            {executions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                No execution attempts recorded yet. Waiting for scheduler or worker pickup.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                {executions.map((exec) => (
                  <div key={exec.id} className="py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          Attempt #{exec.attemptNumber}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">·</span>
                        <span className="font-mono text-slate-600 dark:text-slate-300">
                          {exec.workerThread}
                        </span>
                      </div>
                      <ExecutionStatusText status={exec.status} />
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span>
                        {formatTimeShort(exec.startedAt)} → {formatTimeShort(exec.completedAt)}
                      </span>
                      <span>{formatDuration(exec.durationMs)}</span>
                    </div>
                    {exec.outputSummary && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {exec.outputSummary}
                      </p>
                    )}
                    {exec.errorMessage && (
                      <p className="text-xs font-mono text-red-600 dark:text-red-400 break-words">
                        {exec.errorMessage}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
