import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, ShieldCheck } from 'lucide-react';
import {
  CreateJobPayload,
  JOB_TYPE_METADATA,
  Job,
  JobPriority,
  JobType,
  RetryPolicy,
} from '../types/taskflow';
import { calculateBackoffDelayMs } from '../engine/demoExecutionEngine';

interface CreateJobPageProps {
  retryPolicies: RetryPolicy[];
  onCreateJob: (payload: CreateJobPayload) => Promise<Job>;
  onNavigateQueue: () => void;
}

const JOB_TYPES = Object.keys(JOB_TYPE_METADATA) as JobType[];
const PRIORITIES: JobPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export const CreateJobPage: React.FC<CreateJobPageProps> = ({
  retryPolicies,
  onCreateJob,
  onNavigateQueue,
}) => {
  const defaultPolicy = retryPolicies.find((p) => p.defaultPolicy) ?? retryPolicies[0];

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [jobType, setJobType] = useState<JobType>('DATA_PROCESSING');
  const [priority, setPriority] = useState<JobPriority>('HIGH');
  const [scheduleMode, setScheduleMode] = useState<'immediate' | 'delayed'>('immediate');
  const [delaySeconds, setDelaySeconds] = useState(20);
  const [selectedPolicyId, setSelectedPolicyId] = useState(defaultPolicy?.id ?? 'policy-default');
  const [maxRetries, setMaxRetries] = useState(defaultPolicy?.maxRetries ?? 3);
  const [retryDelayMs, setRetryDelayMs] = useState(defaultPolicy?.baseDelayMs ?? 1000);
  const [backoffMultiplier, setBackoffMultiplier] = useState(defaultPolicy?.backoffMultiplier ?? 2.0);
  const [maxRetryDelayMs, setMaxRetryDelayMs] = useState(defaultPolicy?.maxDelayMs ?? 16000);
  const [timeoutMs, setTimeoutMs] = useState(12000);
  const [simulatedFailAttempts, setSimulatedFailAttempts] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdJob, setCreatedJob] = useState<Job | null>(null);

  const handlePolicySelect = (policyId: string) => {
    setSelectedPolicyId(policyId);
    const p = retryPolicies.find((rp) => rp.id === policyId);
    if (p) {
      setMaxRetries(p.maxRetries);
      setRetryDelayMs(p.baseDelayMs);
      setBackoffMultiplier(p.backoffMultiplier);
      setMaxRetryDelayMs(p.maxDelayMs);
    }
  };

  const backoffSchedule = useMemo(() => {
    const items: Array<{ attempt: number; delayMs: number }> = [];
    for (let i = 1; i <= maxRetries; i++) {
      items.push({
        attempt: i,
        delayMs: calculateBackoffDelayMs(i, retryDelayMs, backoffMultiplier, maxRetryDelayMs),
      });
    }
    return items;
  }, [maxRetries, retryDelayMs, backoffMultiplier, maxRetryDelayMs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCreatedJob(null);

    if (name.trim().length < 3) {
      setErrorMsg('Job name must be at least 3 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const scheduledAt =
        scheduleMode === 'delayed'
          ? new Date(Date.now() + Math.max(5, delaySeconds) * 1000).toISOString()
          : new Date().toISOString();

      const job = await onCreateJob({
        name: name.trim(),
        description: description.trim(),
        jobType,
        priority,
        scheduledAt,
        maxRetries,
        retryDelayMs,
        backoffMultiplier,
        maxRetryDelayMs,
        timeoutMs,
        retryPolicyId: selectedPolicyId,
        simulatedFailAttempts,
      });

      setCreatedJob(job);
      setName('');
      setDescription('');
      setSimulatedFailAttempts(0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to enqueue job.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-2 p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-6"
      >
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Schedule New Execution Job
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Jobs are restricted to safe predefined server-side handlers. Arbitrary user code or shell commands are never executed.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {createdJob && (
          <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Enqueued <strong>{createdJob.name}</strong> (<span className="font-mono">{createdJob.id}</span>) as{' '}
                <strong>{createdJob.status}</strong>.
              </span>
            </div>
            <button
              type="button"
              onClick={onNavigateQueue}
              className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline whitespace-nowrap cursor-pointer"
            >
              Inspect Queue →
            </button>
          </div>
        )}

        {/* Basic Identity */}
        <div className="grid grid-cols-1 gap-4">
          <div>
            <label htmlFor="job-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Job Name *
            </label>
            <input
              id="job-name"
              type="text"
              required
              minLength={3}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Q4 Billing Ledger Aggregation"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="job-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Description
            </label>
            <textarea
              id="job-desc"
              rows={2}
              maxLength={400}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional summary of workload purpose and target dataset..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
            />
          </div>
        </div>

        {/* Job Type & Priority */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="job-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Predefined Safe Handler
            </label>
            <select
              id="job-type"
              value={jobType}
              onChange={(e) => setJobType(e.target.value as JobType)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
            >
              {JOB_TYPES.map((t) => (
                <option key={t} value={t}>
                  {JOB_TYPE_METADATA[t].label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              {JOB_TYPE_METADATA[jobType].summary}
            </p>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Execution Priority
            </span>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    priority === p
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {p.charAt(0) + p.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              Higher priority preempts queued jobs; equal priorities run in strict FIFO order.
            </p>
          </div>
        </div>

        {/* Scheduling Timing */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Execution Timing
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setScheduleMode('immediate')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  scheduleMode === 'immediate'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Immediate Dispatch
              </button>
              <button
                type="button"
                onClick={() => setScheduleMode('delayed')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  scheduleMode === 'delayed'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Schedule Later
              </button>
            </div>

            {scheduleMode === 'delayed' && (
              <div className="flex items-center gap-2 text-xs">
                <label htmlFor="delay-sec" className="text-slate-600 dark:text-slate-300">
                  Run in
                </label>
                <input
                  id="delay-sec"
                  type="number"
                  min={5}
                  max={3600}
                  value={delaySeconds}
                  onChange={(e) => setDelaySeconds(Number(e.target.value))}
                  className="w-24 px-2.5 py-1.5 font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
                <span className="text-slate-500 dark:text-slate-400">seconds</span>
              </div>
            )}
          </div>
        </div>

        {/* Fault Tolerance & Retry Config */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Fault Tolerance & Retry Policy
            </span>
            <select
              aria-label="Retry Policy Preset"
              value={selectedPolicyId}
              onChange={(e) => handlePolicySelect(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"
            >
              {retryPolicies.map((rp) => (
                <option key={rp.id} value={rp.id}>
                  Preset: {rp.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="max-retries" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                Max Retries (0–10)
              </label>
              <input
                id="max-retries"
                type="number"
                min={0}
                max={10}
                value={maxRetries}
                onChange={(e) => setMaxRetries(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="retry-delay" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                Base Retry Delay (ms)
              </label>
              <input
                id="retry-delay"
                type="number"
                min={100}
                max={60000}
                step={100}
                value={retryDelayMs}
                onChange={(e) => setRetryDelayMs(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="timeout-ms" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                Execution Timeout (ms)
              </label>
              <input
                id="timeout-ms"
                type="number"
                min={500}
                max={60000}
                step={500}
                value={timeoutMs}
                onChange={(e) => setTimeoutMs(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Deterministic failure injection for testing backoff recovery */}
          <div className="pt-2">
            <label htmlFor="fail-inject" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
              Synthetic Transient Failures to Inject (Demo Testing: 0 = succeed immediately)
            </label>
            <div className="flex items-center gap-3">
              <input
                id="fail-inject"
                type="range"
                min={0}
                max={4}
                value={simulatedFailAttempts}
                onChange={(e) => setSimulatedFailAttempts(Number(e.target.value))}
                className="w-48 accent-blue-600"
              />
              <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                {simulatedFailAttempts === 0
                  ? '0 failures (normal success)'
                  : `Fail first ${simulatedFailAttempts} attempt${simulatedFailAttempts > 1 ? 's' : ''}`}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              setName('Quarterly Audit Checksum Verification');
              setDescription('Deterministic synthetic dataset validation testing priority queue dispatch.');
              setJobType('FILE_VALIDATION');
              setPriority('HIGH');
            }}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            Fill Sample Payload
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Submit Job to Engine'}
          </button>
        </div>
      </form>

      {/* Right Rail: Backoff Preview & Security Guardrails */}
      <aside className="space-y-5">
        <div className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Computed Backoff Schedule
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Formula: <code className="font-mono">min(base × mult^(n-1), cap)</code>
          </p>
          {backoffSchedule.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
              No automatic retries configured (Fail Fast).
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
              {backoffSchedule.map((row) => (
                <div key={row.attempt} className="py-2 flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Retry #{row.attempt}</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    +{row.delayMs} ms
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
            <h3 className="font-display text-sm font-semibold">Execution Safety Guardrails</h3>
          </div>
          <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
            <li>• Predefined allowlisted Java handlers only; zero arbitrary code evaluation.</li>
            <li>• Strict DTO validation on retry counts (0–10), timeouts (500ms–60s), and payload size.</li>
            <li>• Bounded concurrency pool and active job cap prevent resource exhaustion.</li>
          </ul>
        </div>
      </aside>
    </div>
  );
};
