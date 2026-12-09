import React, { useEffect, useState } from 'react';
import { Ban, CalendarClock, Play, Plus } from 'lucide-react';
import { CreateJobPayload, JOB_TYPE_METADATA, Job } from '../types/taskflow';
import { PriorityText, formatTimeShort } from '../components/StatusText';

interface ScheduledJobsPageProps {
  jobs: Job[];
  onTriggerNow: (jobId: string) => void;
  onCancelJob: (jobId: string) => void;
  onSelectJob: (job: Job) => void;
  onQuickSchedule: (payload: CreateJobPayload) => Promise<Job>;
}

export const ScheduledJobsPage: React.FC<ScheduledJobsPageProps> = ({
  jobs,
  onTriggerNow,
  onCancelJob,
  onSelectJob,
  onQuickSchedule,
}) => {
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const scheduled = jobs
    .filter((j) => j.status === 'SCHEDULED')
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

  const schedulePreset = async (seconds: number, label: string) => {
    await onQuickSchedule({
      name: label,
      description: `Time-triggered synthetic job scheduled +${seconds}s ahead via ScheduledExecutorService.`,
      jobType: 'SYSTEM_HEALTH_CHECK',
      priority: 'MEDIUM',
      scheduledAt: new Date(Date.now() + seconds * 1000).toISOString(),
      maxRetries: 2,
      retryDelayMs: 1000,
      timeoutMs: 10000,
      simulatedDurationMs: 850,
    });
  };

  return (
    <div className="space-y-5">
      <div className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Deferred Time-Triggered Scheduler
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Jobs below wait in <span className="font-mono">SCHEDULED</span> state until their target timestamp arrives, then move automatically into the priority execution queue.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => schedulePreset(15, 'Scheduled Health Probe (+15s)')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Schedule +15s
          </button>
          <button
            type="button"
            onClick={() => schedulePreset(30, 'Deferred Ledger Audit (+30s)')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Schedule +30s
          </button>
        </div>
      </div>

      <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
        {scheduled.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-2">
            <CalendarClock className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="text-sm font-medium text-slate-900 dark:text-white">
              No future scheduled jobs waiting
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Use the quick presets above or Create Job with a future execution time to observe automatic promotion into the priority queue.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/50">
                  <th className="py-3 px-5">Scheduled Job</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Priority</th>
                  <th className="py-3 px-3">Target Time</th>
                  <th className="py-3 px-3 text-right">Countdown</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {scheduled.map((job) => {
                  const remainSec = Math.max(
                    0,
                    Math.ceil((new Date(job.scheduledAt).getTime() - nowMs) / 1000)
                  );
                  return (
                    <tr key={job.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-5">
                        <button
                          type="button"
                          onClick={() => onSelectJob(job)}
                          className="font-medium text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-cyan-400 text-left cursor-pointer"
                        >
                          {job.name}
                        </button>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {job.id}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300">
                        {JOB_TYPE_METADATA[job.jobType].label}
                      </td>
                      <td className="py-3.5 px-3">
                        <PriorityText priority={job.priority} />
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatTimeShort(job.scheduledAt)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-indigo-700 dark:text-indigo-400">
                        {remainSec}s
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onTriggerNow(job.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            Run Now
                          </button>
                          <button
                            type="button"
                            onClick={() => onCancelJob(job.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Ban className="w-3 h-3" />
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
