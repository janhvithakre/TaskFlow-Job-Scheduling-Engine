import React from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Timer,
} from 'lucide-react';
import { ExecutionStatus, JobPriority, JobStatus } from '../types/taskflow';

/**
 * Clean, unboxed status indicator following Zero-Pill discipline:
 * Always conveys state via explicit text + accessible semantic icon (never color alone, never pill boxes).
 */
export const JobStatusText: React.FC<{ status: JobStatus }> = ({ status }) => {
  switch (status) {
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Completed
        </span>
      );
    case 'RUNNING':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-cyan-400 whitespace-nowrap">
          <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
          Running
        </span>
      );
    case 'QUEUED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
          Queued
        </span>
      );
    case 'SCHEDULED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
          <Timer className="w-3.5 h-3.5 shrink-0" />
          Scheduled
        </span>
      );
    case 'RETRYING':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
          Retrying
        </span>
      );
    case 'FAILED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          Failed
        </span>
      );
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
          <Ban className="w-3.5 h-3.5 shrink-0" />
          Cancelled
        </span>
      );
  }
};

export const ExecutionStatusText: React.FC<{ status: ExecutionStatus }> = ({ status }) => {
  switch (status) {
    case 'SUCCESS':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Success
        </span>
      );
    case 'RUNNING':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-cyan-400 whitespace-nowrap">
          <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
          Running
        </span>
      );
    case 'FAILED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          Failed
        </span>
      );
    case 'TIMED_OUT':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <Timer className="w-3.5 h-3.5 shrink-0" />
          Timed Out
        </span>
      );
    case 'INTERRUPTED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
          Interrupted
        </span>
      );
  }
};

export const PriorityText: React.FC<{ priority: JobPriority }> = ({ priority }) => {
  const styles: Record<JobPriority, string> = {
    CRITICAL: 'text-red-700 dark:text-red-400 font-semibold',
    HIGH: 'text-amber-700 dark:text-amber-400 font-semibold',
    MEDIUM: 'text-blue-700 dark:text-blue-400 font-medium',
    LOW: 'text-slate-600 dark:text-slate-400 font-medium',
  };
  const labels: Record<JobPriority, string> = {
    CRITICAL: 'Critical',
    HIGH: 'High',
    MEDIUM: 'Medium',
    LOW: 'Low',
  };
  return <span className={`text-xs whitespace-nowrap ${styles[priority]}`}>{labels[priority]}</span>;
};

export function formatTimeShort(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatDuration(ms: number | null): string {
  if (ms === null || ms === undefined) return '—';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}
