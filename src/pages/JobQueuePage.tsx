import React, { useMemo, useState } from 'react';
import { Ban, ChevronLeft, ChevronRight, Eye, RotateCcw, Search } from 'lucide-react';
import { JOB_TYPE_METADATA, Job, JobPriority, JobStatus } from '../types/taskflow';
import { JobStatusText, PriorityText, formatDuration, formatTimeShort } from '../components/StatusText';

interface JobQueuePageProps {
  jobs: Job[];
  onSelectJob: (job: Job) => void;
  onCancelJob: (jobId: string) => void;
  onRetryJob: (jobId: string) => void;
}

const STATUS_TABS: Array<{ id: 'ALL' | JobStatus; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'RUNNING', label: 'Running' },
  { id: 'QUEUED', label: 'Queued' },
  { id: 'RETRYING', label: 'Retrying' },
  { id: 'SCHEDULED', label: 'Scheduled' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'FAILED', label: 'Failed' },
  { id: 'CANCELLED', label: 'Cancelled' },
];

const PAGE_SIZE = 10;

export const JobQueuePage: React.FC<JobQueuePageProps> = ({
  jobs,
  onSelectJob,
  onCancelJob,
  onRetryJob,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | JobStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | JobPriority>('ALL');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (statusFilter !== 'ALL' && job.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && job.priority !== priorityFilter) return false;
      if (q) {
        return (
          job.name.toLowerCase().includes(q) ||
          job.id.toLowerCase().includes(q) ||
          JOB_TYPE_METADATA[job.jobType].label.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [jobs, search, statusFilter, priorityFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by job ID, name, or type..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="priority-select" className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Priority:
            </label>
            <select
              id="priority-select"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value as 'ALL' | JobPriority);
                setPage(1);
              }}
              className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
            >
              <option value="ALL">All Priorities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>

        {/* Status Segmented Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {STATUS_TABS.map((tab) => {
            const count = tab.id === 'ALL' ? jobs.length : jobs.filter((j) => j.status === tab.id).length;
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label} <span className="font-mono tabular-nums opacity-80">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Queue Data Table */}
      <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/50">
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Job</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Worker</th>
                <th className="py-3 px-3 text-right">Retries</th>
                <th className="py-3 px-3 text-right">Duration</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    No jobs match the active filters.
                  </td>
                </tr>
              ) : (
                pageItems.map((job, idx) => {
                  const canCancel = ['SCHEDULED', 'QUEUED', 'RETRYING'].includes(job.status);
                  const canRetry = job.status === 'FAILED' || job.status === 'CANCELLED';
                  return (
                    <tr
                      key={job.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        #{(safePage - 1) * PAGE_SIZE + idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectJob(job)}
                          className="font-medium text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-cyan-400 text-left cursor-pointer"
                        >
                          {job.name}
                        </button>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {job.id} · Seq {job.sequenceNumber} · {formatTimeShort(job.createdAt)}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {JOB_TYPE_METADATA[job.jobType].shortLabel}
                      </td>
                      <td className="py-3 px-3">
                        <PriorityText priority={job.priority} />
                      </td>
                      <td className="py-3 px-3">
                        <JobStatusText status={job.status} />
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {job.assignedWorker ?? '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {job.retryCount}/{job.maxRetries}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatDuration(job.executionDurationMs)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectJob(job)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            title="Inspect job & execution attempts"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => onCancelJob(job.id)}
                              className="p-1.5 rounded-md text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                              title="Cancel job"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canRetry && (
                            <button
                              type="button"
                              onClick={() => onRetryJob(job.id)}
                              className="p-1.5 rounded-md text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                              title="Manual retry"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="tabular-nums">
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} jobs
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-mono tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
