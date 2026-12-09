import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { ExecutionStatus, Job, JobExecution } from '../types/taskflow';
import { ExecutionStatusText, PriorityText, formatDuration, formatTimeShort } from '../components/StatusText';

interface ExecutionHistoryPageProps {
  executions: JobExecution[];
  jobs: Job[];
  onSelectJob: (job: Job) => void;
}

export const ExecutionHistoryPage: React.FC<ExecutionHistoryPageProps> = ({
  executions,
  jobs,
  onSelectJob,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ExecutionStatus>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return executions.filter((e) => {
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (q) {
        return (
          e.jobName.toLowerCase().includes(q) ||
          e.jobId.toLowerCase().includes(q) ||
          e.workerThread.toLowerCase().includes(q) ||
          e.id.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [executions, search, statusFilter]);

  const exportCsv = () => {
    const header = ['execution_id', 'job_id', 'job_name', 'attempt', 'worker', 'status', 'started_at', 'duration_ms', 'error'];
    const rows = filtered.map((e) => [
      e.id,
      e.jobId,
      `"${e.jobName.replace(/"/g, '""')}"`,
      String(e.attemptNumber),
      e.workerThread,
      e.status,
      e.startedAt,
      e.durationMs !== null ? String(e.durationMs) : '',
      `"${(e.errorMessage ?? '').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taskflow-executions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by execution ID, job name, or worker thread..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>

          <select
            aria-label="Filter execution outcome"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ExecutionStatus)}
            className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Outcomes ({executions.length})</option>
            <option value="SUCCESS">Success</option>
            <option value="FAILED">Failed</option>
            <option value="TIMED_OUT">Timed Out</option>
            <option value="INTERRUPTED">Interrupted</option>
            <option value="RUNNING">Running</option>
          </select>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/50">
                <th className="py-3 px-4">Execution ID</th>
                <th className="py-3 px-4">Job</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3 text-right">Attempt</th>
                <th className="py-3 px-3">Worker Thread</th>
                <th className="py-3 px-3">Outcome</th>
                <th className="py-3 px-3">Started</th>
                <th className="py-3 px-4 text-right">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    No execution records found matching the current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((exec) => {
                  const parentJob = jobs.find((j) => j.id === exec.jobId);
                  return (
                    <tr key={exec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {exec.id}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => parentJob && onSelectJob(parentJob)}
                          className="font-medium text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-cyan-400 text-left cursor-pointer"
                        >
                          {exec.jobName}
                        </button>
                        {exec.errorMessage && (
                          <div className="text-[11px] font-mono text-red-600 dark:text-red-400 truncate max-w-md mt-0.5">
                            {exec.errorMessage}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <PriorityText priority={exec.priority} />
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        #{exec.attemptNumber}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {exec.workerThread}
                      </td>
                      <td className="py-3 px-3">
                        <ExecutionStatusText status={exec.status} />
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatTimeShort(exec.startedAt)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatDuration(exec.durationMs)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
