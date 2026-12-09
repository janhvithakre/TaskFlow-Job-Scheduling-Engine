import {
  BenchmarkRunResult,
  CreateJobPayload,
  DashboardMetrics,
  DemoScenarioId,
  JOB_TYPE_METADATA,
  Job,
  JobExecution,
  JobPriority,
  JobType,
  PRIORITY_WEIGHT,
  RetryPolicy,
  TelemetryPoint,
  WorkerSnapshot,
} from '../types/taskflow';

const MAX_JOBS_CAP = 150;

export function calculateBackoffDelayMs(
  attemptNumber: number,
  baseDelayMs: number,
  multiplier: number,
  maxDelayMs: number
): number {
  const exponent = Math.max(0, attemptNumber - 1);
  const raw = Math.round(baseDelayMs * Math.pow(multiplier, exponent));
  return Math.min(raw, maxDelayMs);
}

export function compareJobsByPriorityAndFifo(a: Job, b: Job): number {
  const priorityDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
  if (priorityDiff !== 0) return priorityDiff;
  return a.sequenceNumber - b.sequenceNumber;
}

const DEFAULT_RETRY_POLICIES: RetryPolicy[] = [
  {
    id: 'policy-default',
    name: 'Standard Exponential',
    description: 'Balanced exponential backoff for general background tasks and report pipelines.',
    maxRetries: 3,
    baseDelayMs: 1000,
    backoffMultiplier: 2.0,
    maxDelayMs: 16000,
    defaultPolicy: true,
  },
  {
    id: 'policy-critical',
    name: 'Fast Recovery (Critical)',
    description: 'Rapid initial retry cadence with up to 5 attempts for time-sensitive payment and order jobs.',
    maxRetries: 5,
    baseDelayMs: 600,
    backoffMultiplier: 2.0,
    maxDelayMs: 12000,
    defaultPolicy: false,
  },
  {
    id: 'policy-batch',
    name: 'Conservative Batch',
    description: 'Wider backoff intervals for heavy batch ETL workloads to avoid downstream saturation.',
    maxRetries: 4,
    baseDelayMs: 2000,
    backoffMultiplier: 2.5,
    maxDelayMs: 30000,
    defaultPolicy: false,
  },
  {
    id: 'policy-none',
    name: 'Fail Fast (No Retry)',
    description: 'Executes once without automatic retry. Ideal for non-idempotent health diagnostics.',
    maxRetries: 0,
    baseDelayMs: 1000,
    backoffMultiplier: 1.0,
    maxDelayMs: 1000,
    defaultPolicy: false,
  },
];

interface RunningHandle {
  jobId: string;
  executionId: string;
  workerId: string;
  timerId: ReturnType<typeof setTimeout>;
  startedAtMs: number;
}

type EngineListener = () => void;

export class DemoExecutionEngine {
  private jobs: Job[] = [];
  private executions: JobExecution[] = [];
  private retryPolicies: RetryPolicy[] = DEFAULT_RETRY_POLICIES.map((p) => ({ ...p }));
  private workers: WorkerSnapshot[] = [];
  private telemetry: TelemetryPoint[] = [];
  private activeJobIds = new Set<string>();
  private runningHandles = new Map<string, RunningHandle>();
  private listeners = new Set<EngineListener>();

  private sequenceCounter = 1000;
  private executionCounter = 5000;
  private engineStartedAtMs = Date.now();
  private maxWorkers = 4;
  private tickInterval: ReturnType<typeof setInterval> | null = null;
  private telemetryInterval: ReturnType<typeof setInterval> | null = null;
  private recentAlerts: Array<{ id: string; timestamp: string; level: 'info' | 'warning' | 'error'; message: string; jobId?: string }> = [];

  constructor() {
    this.initWorkers(this.maxWorkers);
    this.seedInitialSyntheticState();
    this.startLoop();
  }

  private initWorkers(count: number) {
    const existingById = new Map(this.workers.map((w) => [w.workerId, w]));
    const next: WorkerSnapshot[] = [];
    for (let i = 1; i <= count; i++) {
      const workerId = `worker-${i}`;
      const prev = existingById.get(workerId);
      if (prev) {
        next.push(prev);
      } else {
        next.push({
          workerId,
          threadName: `taskflow-worker-${i}`,
          state: 'IDLE',
          currentJobId: null,
          currentJobName: null,
          currentJobPriority: null,
          currentJobStartedAt: null,
          jobsCompleted: 0,
          jobsFailed: 0,
          totalBusyTimeMs: 0,
          utilisationPercent: 0,
        });
      }
    }
    this.workers = next;
  }

  private seedInitialSyntheticState() {
    const now = Date.now();
    // Seed 7 deterministic synthetic completed/failed/scheduled baseline records so charts and tables
    // immediately showcase truthful dynamically-computed state on initial open.
    const initialSeeds: Array<{
      name: string;
      description: string;
      jobType: JobType;
      priority: JobPriority;
      status: 'COMPLETED' | 'FAILED' | 'SCHEDULED';
      offsetCreatedMs: number;
      durationMs: number;
      retries: number;
      maxRetries: number;
      workerIdx: number;
      error?: string;
      futureScheduleMs?: number;
    }> = [
      {
        name: 'Daily Revenue Ledger Rollup',
        description: 'Synthetic financial aggregation across 12,400 order line items.',
        jobType: 'REPORT_GENERATION',
        priority: 'HIGH',
        status: 'COMPLETED',
        offsetCreatedMs: -42000,
        durationMs: 1320,
        retries: 0,
        maxRetries: 3,
        workerIdx: 0,
      },
      {
        name: 'Inventory CSV Schema Verification',
        description: 'Validates synthetic SKU manifest headers, column types, and SHA-256 checksums.',
        jobType: 'FILE_VALIDATION',
        priority: 'MEDIUM',
        status: 'COMPLETED',
        offsetCreatedMs: -36000,
        durationMs: 890,
        retries: 0,
        maxRetries: 3,
        workerIdx: 1,
      },
      {
        name: 'Order #84921 Confirmation Dispatch',
        description: 'Simulated outbound notification with transient 503 failure on attempt 1 and recovery on attempt 2.',
        jobType: 'NOTIFICATION_SIMULATION',
        priority: 'CRITICAL',
        status: 'COMPLETED',
        offsetCreatedMs: -28000,
        durationMs: 740,
        retries: 1,
        maxRetries: 3,
        workerIdx: 2,
      },
      {
        name: 'Telemetry Partition Compaction',
        description: 'Synthetic batch compression and deduplication of hourly metrics partition.',
        jobType: 'DATA_PROCESSING',
        priority: 'LOW',
        status: 'COMPLETED',
        offsetCreatedMs: -21000,
        durationMs: 1780,
        retries: 0,
        maxRetries: 4,
        workerIdx: 3,
      },
      {
        name: 'Core Queue & Pool Readiness Probe',
        description: 'Periodic diagnostic verifying database pool latency and queue consumer heartbeat.',
        jobType: 'SYSTEM_HEALTH_CHECK',
        priority: 'HIGH',
        status: 'COMPLETED',
        offsetCreatedMs: -14000,
        durationMs: 520,
        retries: 0,
        maxRetries: 2,
        workerIdx: 0,
      },
      {
        name: 'Legacy ERP Webhook Sync (Simulated Exhaustion)',
        description: 'Synthetic webhook demonstrating retry exhaustion after 2 failed attempts for triage workflow.',
        jobType: 'NOTIFICATION_SIMULATION',
        priority: 'HIGH',
        status: 'FAILED',
        offsetCreatedMs: -11000,
        durationMs: 910,
        retries: 2,
        maxRetries: 2,
        workerIdx: 1,
        error: 'TransientGatewayException: Simulated HTTP 503 Service Unavailable after 3 total attempts',
      },
      {
        name: 'Scheduled Nightly Integrity Audit',
        description: 'Deferred file integrity check scheduled automatically in the time-triggered queue.',
        jobType: 'FILE_VALIDATION',
        priority: 'MEDIUM',
        status: 'SCHEDULED',
        offsetCreatedMs: -4000,
        durationMs: 1100,
        retries: 0,
        maxRetries: 3,
        workerIdx: 0,
        futureScheduleMs: 45000,
      },
    ];

    for (const seed of initialSeeds) {
      const seq = ++this.sequenceCounter;
      const jobId = `job-${seq}`;
      const createdAtMs = now + seed.offsetCreatedMs;
      const scheduledAtMs = seed.futureScheduleMs ? now + seed.futureScheduleMs : createdAtMs;
      const worker = this.workers[seed.workerIdx];

      const job: Job = {
        id: jobId,
        sequenceNumber: seq,
        name: seed.name,
        description: seed.description,
        jobType: seed.jobType,
        priority: seed.priority,
        status: seed.status,
        scheduledAt: new Date(scheduledAtMs).toISOString(),
        createdAt: new Date(createdAtMs).toISOString(),
        startedAt: seed.status === 'SCHEDULED' ? null : new Date(createdAtMs + 250).toISOString(),
        completedAt:
          seed.status === 'SCHEDULED'
            ? null
            : new Date(createdAtMs + 250 + seed.durationMs).toISOString(),
        nextRetryAt: null,
        retryCount: seed.retries,
        maxRetries: seed.maxRetries,
        retryDelayMs: 1000,
        backoffMultiplier: 2.0,
        maxRetryDelayMs: 16000,
        timeoutMs: 15000,
        executionDurationMs: seed.status === 'SCHEDULED' ? null : seed.durationMs,
        lastError: seed.error ?? null,
        assignedWorker: null,
        retryPolicyId: 'policy-default',
        simulatedDurationMs: seed.durationMs,
        simulatedFailAttempts: 0,
        scenarioTag: 'Initial Synthetic Seed',
      };

      this.jobs.push(job);

      if (seed.status !== 'SCHEDULED') {
        // Add failed retry attempt(s) if retries > 0
        for (let attempt = 1; attempt <= seed.retries; attempt++) {
          const execId = `exec-${++this.executionCounter}`;
          const attStart = createdAtMs + (attempt - 1) * 1400;
          const attDur = Math.round(seed.durationMs * 0.72);
          this.executions.push({
            id: execId,
            jobId,
            jobName: seed.name,
            jobType: seed.jobType,
            priority: seed.priority,
            attemptNumber: attempt,
            workerThread: worker.threadName,
            status: 'FAILED',
            startedAt: new Date(attStart).toISOString(),
            completedAt: new Date(attStart + attDur).toISOString(),
            durationMs: attDur,
            errorMessage: `TransientGatewayException: Simulated upstream timeout on attempt ${attempt}`,
            outputSummary: null,
          });
          worker.jobsFailed += 1;
          worker.totalBusyTimeMs += attDur;
        }

        // Final attempt
        const finalExecId = `exec-${++this.executionCounter}`;
        const finalStart = createdAtMs + seed.retries * 1400 + 250;
        this.executions.push({
          id: finalExecId,
          jobId,
          jobName: seed.name,
          jobType: seed.jobType,
          priority: seed.priority,
          attemptNumber: seed.retries + 1,
          workerThread: worker.threadName,
          status: seed.status === 'COMPLETED' ? 'SUCCESS' : 'FAILED',
          startedAt: new Date(finalStart).toISOString(),
          completedAt: new Date(finalStart + seed.durationMs).toISOString(),
          durationMs: seed.durationMs,
          errorMessage: seed.error ?? null,
          outputSummary:
            seed.status === 'COMPLETED'
              ? `Synthetic ${JOB_TYPE_METADATA[seed.jobType].label} completed cleanly in ${seed.durationMs}ms.`
              : null,
        });

        if (seed.status === 'COMPLETED') {
          worker.jobsCompleted += 1;
        } else {
          worker.jobsFailed += 1;
          this.pushAlert('error', `${seed.name} exhausted retries (${seed.retries}/${seed.maxRetries})`, jobId);
        }
        worker.totalBusyTimeMs += seed.durationMs;
      }
    }

    // Build 6 baseline telemetry points reflecting the seeded history
    for (let i = 5; i >= 0; i--) {
      const ts = new Date(now - i * 4000);
      this.telemetry.push({
        timestamp: ts.toISOString(),
        timeLabel: ts.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        queueDepth: Math.max(0, 3 - Math.floor((5 - i) / 2)),
        runningCount: i > 1 ? Math.min(2, i - 1) : 0,
        completedTotal: Math.min(5, 5 - Math.floor(i / 2)),
        failedTotal: i <= 2 ? 1 : 0,
        avgDurationMs: 1050,
        workerUtilisation: i > 1 ? Math.min(50, (i - 1) * 25) : 0,
      });
    }
    this.recomputeWorkerUtilisation();
  }

  private pushAlert(level: 'info' | 'warning' | 'error', message: string, jobId?: string) {
    this.recentAlerts.unshift({
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      level,
      message,
      jobId,
    });
    if (this.recentAlerts.length > 25) {
      this.recentAlerts.length = 25;
    }
  }

  private startLoop() {
    if (this.tickInterval) return;
    this.tickInterval = setInterval(() => this.tick(), 160);
    this.telemetryInterval = setInterval(() => this.recordTelemetrySnapshot(), 2200);
  }

  public dispose() {
    if (this.tickInterval) clearInterval(this.tickInterval);
    if (this.telemetryInterval) clearInterval(this.telemetryInterval);
    this.runningHandles.forEach((h) => clearTimeout(h.timerId));
    this.runningHandles.clear();
  }

  public subscribe(listener: EngineListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    this.recomputeWorkerUtilisation();
    this.listeners.forEach((l) => l());
  }

  private recomputeWorkerUtilisation() {
    const elapsedWindowMs = Math.max(10000, Date.now() - this.engineStartedAtMs);
    for (const w of this.workers) {
      let busy = w.totalBusyTimeMs;
      if (w.state === 'BUSY' && w.currentJobStartedAt) {
        busy += Math.max(0, Date.now() - new Date(w.currentJobStartedAt).getTime());
      }
      const pct = Math.min(100, Math.round((busy / elapsedWindowMs) * 100));
      w.utilisationPercent = w.state === 'BUSY' ? Math.max(pct, 25) : pct;
    }
  }

  private recordTelemetrySnapshot() {
    const m = this.getMetrics();
    const now = new Date();
    this.telemetry.push({
      timestamp: now.toISOString(),
      timeLabel: now.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      queueDepth: m.pendingJobs + m.retryingJobs,
      runningCount: m.runningJobs,
      completedTotal: m.successfulJobs,
      failedTotal: m.failedJobs,
      avgDurationMs: m.averageExecutionTimeMs,
      workerUtilisation: m.workerUtilisationPercent,
    });
    if (this.telemetry.length > 28) {
      this.telemetry.shift();
    }
    this.emit();
  }

  private tick() {
    const now = Date.now();
    let changed = false;

    // 1. Promote SCHEDULED jobs when scheduledAt <= now
    for (const job of this.jobs) {
      if (job.status === 'SCHEDULED' && new Date(job.scheduledAt).getTime() <= now) {
        job.status = 'QUEUED';
        this.pushAlert('info', `Scheduled job "${job.name}" promoted to priority queue`, job.id);
        changed = true;
      }
      if (job.status === 'RETRYING' && job.nextRetryAt && new Date(job.nextRetryAt).getTime() <= now) {
        job.status = 'QUEUED';
        job.nextRetryAt = null;
        this.pushAlert('info', `Backoff elapsed for "${job.name}" — re-enqueued (retry ${job.retryCount}/${job.maxRetries})`, job.id);
        changed = true;
      }
    }

    // 2. Dispatch highest priority QUEUED jobs to idle workers (FIFO for equal priority)
    const idleWorkers = this.workers.filter((w) => w.state === 'IDLE');
    if (idleWorkers.length > 0) {
      const queuedJobs = this.jobs
        .filter((j) => j.status === 'QUEUED' && !this.activeJobIds.has(j.id))
        .sort(compareJobsByPriorityAndFifo);

      const dispatchCount = Math.min(idleWorkers.length, queuedJobs.length);
      for (let i = 0; i < dispatchCount; i++) {
        this.startExecution(queuedJobs[i], idleWorkers[i]);
        changed = true;
      }
    }

    if (changed) {
      this.emit();
    }
  }

  private startExecution(job: Job, worker: WorkerSnapshot) {
    // Duplicate concurrent execution prevention
    if (this.activeJobIds.has(job.id)) return;
    this.activeJobIds.add(job.id);

    const nowIso = new Date().toISOString();
    const attemptNumber = job.retryCount + 1;
    const executionId = `exec-${++this.executionCounter}`;

    job.status = 'RUNNING';
    job.startedAt = job.startedAt ?? nowIso;
    job.assignedWorker = worker.threadName;

    worker.state = 'BUSY';
    worker.currentJobId = job.id;
    worker.currentJobName = job.name;
    worker.currentJobPriority = job.priority;
    worker.currentJobStartedAt = nowIso;

    const execution: JobExecution = {
      id: executionId,
      jobId: job.id,
      jobName: job.name,
      jobType: job.jobType,
      priority: job.priority,
      attemptNumber,
      workerThread: worker.threadName,
      status: 'RUNNING',
      startedAt: nowIso,
      completedAt: null,
      durationMs: null,
      errorMessage: null,
      outputSummary: null,
    };
    this.executions.unshift(execution);

    const targetDuration = job.simulatedDurationMs ?? JOB_TYPE_METADATA[job.jobType].defaultDurationMs;
    const willTimeout = targetDuration > job.timeoutMs;
    const willFailTransient = !willTimeout && (job.simulatedFailAttempts ?? 0) >= attemptNumber;
    const effectiveWaitMs = willTimeout
      ? job.timeoutMs
      : willFailTransient
      ? Math.max(420, Math.round(targetDuration * 0.65))
      : targetDuration;

    const startedAtMs = Date.now();
    const timerId = setTimeout(() => {
      this.finishExecution(job.id, executionId, worker.workerId, startedAtMs, willTimeout, willFailTransient);
    }, effectiveWaitMs);

    this.runningHandles.set(job.id, {
      jobId: job.id,
      executionId,
      workerId: worker.workerId,
      timerId,
      startedAtMs,
    });
  }

  private finishExecution(
    jobId: string,
    executionId: string,
    workerId: string,
    startedAtMs: number,
    timedOut: boolean,
    transientFail: boolean
  ) {
    this.runningHandles.delete(jobId);
    this.activeJobIds.delete(jobId);

    const job = this.jobs.find((j) => j.id === jobId);
    const execution = this.executions.find((e) => e.id === executionId);
    const worker = this.workers.find((w) => w.workerId === workerId);
    const durationMs = Math.max(10, Date.now() - startedAtMs);
    const completedIso = new Date().toISOString();

    if (worker) {
      worker.state = 'IDLE';
      worker.currentJobId = null;
      worker.currentJobName = null;
      worker.currentJobPriority = null;
      worker.currentJobStartedAt = null;
      worker.totalBusyTimeMs += durationMs;
    }

    if (!job || !execution) {
      this.emit();
      return;
    }

    job.assignedWorker = null;
    execution.completedAt = completedIso;
    execution.durationMs = durationMs;

    if (timedOut || transientFail) {
      const errorMsg = timedOut
        ? `ExecutionTimeoutException: Exceeded configured timeout limit of ${job.timeoutMs}ms`
        : `TransientGatewayException: Simulated upstream 503 failure on attempt ${execution.attemptNumber}`;

      execution.status = timedOut ? 'TIMED_OUT' : 'FAILED';
      execution.errorMessage = errorMsg;
      job.lastError = errorMsg;
      job.executionDurationMs = durationMs;
      if (worker) worker.jobsFailed += 1;

      if (job.retryCount < job.maxRetries) {
        job.retryCount += 1;
        const backoffMs = calculateBackoffDelayMs(
          job.retryCount,
          job.retryDelayMs,
          job.backoffMultiplier,
          job.maxRetryDelayMs
        );
        job.status = 'RETRYING';
        job.nextRetryAt = new Date(Date.now() + backoffMs).toISOString();
        this.pushAlert(
          'warning',
          `"${job.name}" failed attempt ${execution.attemptNumber} — exponential backoff ${backoffMs}ms (retry ${job.retryCount}/${job.maxRetries})`,
          job.id
        );
      } else {
        job.status = 'FAILED';
        job.completedAt = completedIso;
        this.pushAlert(
          'error',
          `"${job.name}" failed permanently after ${execution.attemptNumber} attempt(s)`,
          job.id
        );
      }
    } else {
      execution.status = 'SUCCESS';
      execution.outputSummary = `Synthetic ${JOB_TYPE_METADATA[job.jobType].label} succeeded on ${execution.workerThread} in ${durationMs}ms.`;
      job.status = 'COMPLETED';
      job.completedAt = completedIso;
      job.executionDurationMs = durationMs;
      job.lastError = null;
      if (worker) worker.jobsCompleted += 1;
      if (job.retryCount > 0) {
        this.pushAlert('info', `"${job.name}" recovered automatically on attempt ${execution.attemptNumber}`, job.id);
      }
    }

    this.recordTelemetrySnapshot();
    this.emit();
  }

  // --- Public API methods matching REST contract ---

  public createJob(payload: CreateJobPayload): Job {
    if (this.jobs.length >= MAX_JOBS_CAP) {
      throw new Error(`Demo safety guardrail reached: maximum ${MAX_JOBS_CAP} jobs permitted per session. Reset demo data to continue.`);
    }
    const trimmedName = payload.name.trim();
    if (trimmedName.length < 3 || trimmedName.length > 120) {
      throw new Error('Job name must be between 3 and 120 characters.');
    }
    if (payload.maxRetries < 0 || payload.maxRetries > 10) {
      throw new Error('Maximum retries must be between 0 and 10.');
    }
    if (payload.retryDelayMs < 100 || payload.retryDelayMs > 60000) {
      throw new Error('Retry delay must be between 100ms and 60,000ms.');
    }
    if (payload.timeoutMs < 500 || payload.timeoutMs > 60000) {
      throw new Error('Execution timeout must be between 500ms and 60,000ms.');
    }

    const seq = ++this.sequenceCounter;
    const now = Date.now();
    const scheduledMs = payload.scheduledAt ? new Date(payload.scheduledAt).getTime() : now;
    const isFuture = scheduledMs > now + 1000;

    const job: Job = {
      id: `job-${seq}`,
      sequenceNumber: seq,
      name: trimmedName,
      description: payload.description.trim() || `Synthetic ${JOB_TYPE_METADATA[payload.jobType].label} task.`,
      jobType: payload.jobType,
      priority: payload.priority,
      status: isFuture ? 'SCHEDULED' : 'QUEUED',
      scheduledAt: new Date(scheduledMs).toISOString(),
      createdAt: new Date(now).toISOString(),
      startedAt: null,
      completedAt: null,
      nextRetryAt: null,
      retryCount: 0,
      maxRetries: payload.maxRetries,
      retryDelayMs: payload.retryDelayMs,
      backoffMultiplier: payload.backoffMultiplier ?? 2.0,
      maxRetryDelayMs: payload.maxRetryDelayMs ?? 16000,
      timeoutMs: payload.timeoutMs,
      executionDurationMs: null,
      lastError: null,
      assignedWorker: null,
      retryPolicyId: payload.retryPolicyId ?? 'policy-default',
      simulatedDurationMs: payload.simulatedDurationMs ?? JOB_TYPE_METADATA[payload.jobType].defaultDurationMs,
      simulatedFailAttempts: payload.simulatedFailAttempts ?? 0,
      scenarioTag: payload.scenarioTag,
    };

    this.jobs.unshift(job);
    this.pushAlert('info', `Enqueued ${job.priority} job "${job.name}" (${job.id})`, job.id);
    this.emit();
    return job;
  }

  public cancelJob(jobId: string): Job {
    const job = this.jobs.find((j) => j.id === jobId);
    if (!job) throw new Error(`Job ${jobId} not found.`);
    if (!['SCHEDULED', 'QUEUED', 'RETRYING'].includes(job.status)) {
      throw new Error(`Cannot cancel job in ${job.status} state.`);
    }
    job.status = 'CANCELLED';
    job.nextRetryAt = null;
    job.completedAt = new Date().toISOString();
    this.pushAlert('warning', `Cancelled job "${job.name}" (${job.id})`, job.id);
    this.emit();
    return job;
  }

  public triggerScheduledNow(jobId: string): Job {
    const job = this.jobs.find((j) => j.id === jobId);
    if (!job) throw new Error(`Job ${jobId} not found.`);
    if (job.status !== 'SCHEDULED') {
      throw new Error('Only SCHEDULED jobs can be triggered immediately.');
    }
    job.scheduledAt = new Date().toISOString();
    job.status = 'QUEUED';
    this.pushAlert('info', `Manually triggered scheduled job "${job.name}"`, job.id);
    this.emit();
    return job;
  }

  public retryJob(jobId: string): Job {
    const job = this.jobs.find((j) => j.id === jobId);
    if (!job) throw new Error(`Job ${jobId} not found.`);
    if (job.status !== 'FAILED' && job.status !== 'CANCELLED') {
      throw new Error(`Only FAILED or CANCELLED jobs can be manually retried (current: ${job.status}).`);
    }
    job.status = 'QUEUED';
    job.retryCount = 0;
    job.nextRetryAt = null;
    job.completedAt = null;
    job.lastError = null;
    // Clear deterministic failure trap so operator manual retry recovers cleanly
    job.simulatedFailAttempts = 0;
    job.sequenceNumber = ++this.sequenceCounter;
    this.pushAlert('info', `Operator manually re-queued "${job.name}" (${job.id})`, job.id);
    this.emit();
    return job;
  }

  public retryAllFailed(): number {
    const failed = this.jobs.filter((j) => j.status === 'FAILED');
    failed.forEach((j) => this.retryJob(j.id));
    return failed.length;
  }

  public simulateRestartRecovery(): number {
    const runningIds = Array.from(this.runningHandles.keys());
    let recovered = 0;

    for (const jobId of runningIds) {
      const handle = this.runningHandles.get(jobId);
      if (!handle) continue;
      clearTimeout(handle.timerId);
      this.runningHandles.delete(jobId);
      this.activeJobIds.delete(jobId);

      const job = this.jobs.find((j) => j.id === jobId);
      const exec = this.executions.find((e) => e.id === handle.executionId);
      const worker = this.workers.find((w) => w.workerId === handle.workerId);

      const dur = Math.max(10, Date.now() - handle.startedAtMs);
      if (exec) {
        exec.status = 'INTERRUPTED';
        exec.completedAt = new Date().toISOString();
        exec.durationMs = dur;
        exec.errorMessage = 'Instance restart simulated — interrupted in-flight execution; recovered on boot (at-least-once).';
      }
      if (worker) {
        worker.state = 'IDLE';
        worker.currentJobId = null;
        worker.currentJobName = null;
        worker.currentJobPriority = null;
        worker.currentJobStartedAt = null;
      }
      if (job) {
        job.status = 'QUEUED';
        job.assignedWorker = null;
        job.lastError = 'Recovered from interrupted RUNNING state after instance restart';
        recovered++;
      }
    }

    this.pushAlert(
      'warning',
      recovered > 0
        ? `Simulated instance restart: recovered ${recovered} interrupted RUNNING job(s) back to QUEUED (at-least-once semantics).`
        : 'Simulated instance restart: startup recovery scan found 0 interrupted RUNNING jobs.'
    );
    this.emit();
    return recovered;
  }

  public setMaxWorkers(count: number) {
    const clamped = Math.max(1, Math.min(8, Math.round(count)));
    this.maxWorkers = clamped;
    // Keep busy workers alive if shrinking, otherwise resize cleanly
    if (clamped >= this.workers.length) {
      this.initWorkers(clamped);
    } else {
      const busy = this.workers.filter((w) => w.state === 'BUSY');
      const idle = this.workers.filter((w) => w.state === 'IDLE');
      this.workers = [...busy, ...idle].slice(0, Math.max(clamped, busy.length));
    }
    this.pushAlert('info', `Worker pool concurrency cap updated to ${clamped} thread(s).`);
    this.emit();
  }

  public updateRetryPolicy(policy: RetryPolicy): RetryPolicy {
    const idx = this.retryPolicies.findIndex((p) => p.id === policy.id);
    if (idx === -1) {
      this.retryPolicies.push(policy);
    } else {
      this.retryPolicies[idx] = { ...policy };
    }
    if (policy.defaultPolicy) {
      this.retryPolicies.forEach((p) => {
        if (p.id !== policy.id) p.defaultPolicy = false;
      });
    }
    this.emit();
    return policy;
  }

  public runDemoScenario(scenario: DemoScenarioId): Job[] {
    const created: Job[] = [];
    if (scenario === 'ecommerce-orders') {
      // Enqueue mixed priorities simultaneously — engine executes CRITICAL -> HIGH (FIFO) -> MEDIUM -> LOW
      const specs: CreateJobPayload[] = [
        {
          name: 'Archive Quarterly Marketing Leads',
          description: 'Low-priority synthetic archival job submitted first to prove priority preemption.',
          jobType: 'DATA_PROCESSING',
          priority: 'LOW',
          maxRetries: 2,
          retryDelayMs: 1000,
          timeoutMs: 12000,
          simulatedDurationMs: 1400,
          scenarioTag: 'Scenario 1: E-Commerce Orders',
        },
        {
          name: 'Order #90412 — Invoice PDF Generation',
          description: 'Medium-priority synthetic invoice generation for standard checkout.',
          jobType: 'REPORT_GENERATION',
          priority: 'MEDIUM',
          maxRetries: 3,
          retryDelayMs: 1000,
          timeoutMs: 12000,
          simulatedDurationMs: 1250,
          scenarioTag: 'Scenario 1: E-Commerce Orders',
        },
        {
          name: 'Order #90415 — Express Warehouse Allocation (FIFO #1)',
          description: 'First HIGH-priority order submitted; executes ahead of FIFO #2.',
          jobType: 'DATA_PROCESSING',
          priority: 'HIGH',
          maxRetries: 3,
          retryDelayMs: 1000,
          timeoutMs: 12000,
          simulatedDurationMs: 1150,
          scenarioTag: 'Scenario 1: E-Commerce Orders',
        },
        {
          name: 'Order #90416 — Express Warehouse Allocation (FIFO #2)',
          description: 'Second HIGH-priority order submitted; preserves FIFO tie-breaking.',
          jobType: 'DATA_PROCESSING',
          priority: 'HIGH',
          maxRetries: 3,
          retryDelayMs: 1000,
          timeoutMs: 12000,
          simulatedDurationMs: 1150,
          scenarioTag: 'Scenario 1: E-Commerce Orders',
        },
        {
          name: 'Fraud Risk & Card Hold Verification',
          description: 'CRITICAL checkout verification preempting lower priority jobs immediately.',
          jobType: 'FILE_VALIDATION',
          priority: 'CRITICAL',
          maxRetries: 3,
          retryDelayMs: 800,
          timeoutMs: 10000,
          simulatedDurationMs: 1100,
          scenarioTag: 'Scenario 1: E-Commerce Orders',
        },
        {
          name: 'VIP Order #90418 — Instant Dispatch Confirmation',
          description: 'CRITICAL notification job validating multi-worker priority dispatch.',
          jobType: 'NOTIFICATION_SIMULATION',
          priority: 'CRITICAL',
          maxRetries: 3,
          retryDelayMs: 800,
          timeoutMs: 10000,
          simulatedDurationMs: 950,
          scenarioTag: 'Scenario 1: E-Commerce Orders',
        },
      ];
      specs.forEach((s) => created.push(this.createJob(s)));
    } else if (scenario === 'payment-recovery') {
      // Scenario 2: Controlled transient failure, exponential backoff (1s -> 2s), automatic recovery on attempt 3
      created.push(
        this.createJob({
          name: 'Payment Settlement #TX-7721 (Auto-Recovery)',
          description: 'Deterministic transient 503 failure on attempts 1 & 2, exponential backoff (1000ms -> 2000ms), recovers on attempt 3.',
          jobType: 'NOTIFICATION_SIMULATION',
          priority: 'CRITICAL',
          maxRetries: 3,
          retryDelayMs: 1000,
          backoffMultiplier: 2.0,
          maxRetryDelayMs: 10000,
          timeoutMs: 10000,
          simulatedDurationMs: 950,
          simulatedFailAttempts: 2,
          scenarioTag: 'Scenario 2: Payment Failure Recovery',
        })
      );
      created.push(
        this.createJob({
          name: 'Ledger Reconciliation Webhook (Retry Exhaustion)',
          description: 'Deterministic failure exceeding maxRetries (1) to demonstrate Failed Jobs triage and manual retry.',
          jobType: 'NOTIFICATION_SIMULATION',
          priority: 'HIGH',
          maxRetries: 1,
          retryDelayMs: 900,
          backoffMultiplier: 2.0,
          maxRetryDelayMs: 8000,
          timeoutMs: 10000,
          simulatedDurationMs: 800,
          simulatedFailAttempts: 3,
          scenarioTag: 'Scenario 2: Payment Failure Recovery',
        })
      );
      created.push(
        this.createJob({
          name: 'Payment Gateway Health Probe',
          description: 'Concurrent health probe verifying system availability during backoff window.',
          jobType: 'SYSTEM_HEALTH_CHECK',
          priority: 'MEDIUM',
          maxRetries: 2,
          retryDelayMs: 1000,
          timeoutMs: 8000,
          simulatedDurationMs: 700,
          simulatedFailAttempts: 0,
          scenarioTag: 'Scenario 2: Payment Failure Recovery',
        })
      );
    } else if (scenario === 'batch-processing') {
      // Scenario 3: 10 concurrent synthetic chunks saturating the bounded worker pool
      for (let i = 1; i <= 10; i++) {
        const isValidation = i % 3 === 0;
        created.push(
          this.createJob({
            name: `Batch Partition #${String(i).padStart(2, '0')} — ${isValidation ? 'Checksum Validation' : 'ETL Transform'}`,
            description: `Synthetic partition ${i} of 10 demonstrating bounded ${this.maxWorkers}-worker concurrency and queue draining.`,
            jobType: isValidation ? 'FILE_VALIDATION' : 'DATA_PROCESSING',
            priority: i <= 2 ? 'HIGH' : i <= 7 ? 'MEDIUM' : 'LOW',
            maxRetries: 2,
            retryDelayMs: 1000,
            timeoutMs: 15000,
            simulatedDurationMs: 1100 + (i % 4) * 260,
            simulatedFailAttempts: 0,
            scenarioTag: 'Scenario 3: Batch Data Processing',
          })
        );
      }
    }
    this.emit();
    return created;
  }

  public resetDemoData() {
    this.runningHandles.forEach((h) => clearTimeout(h.timerId));
    this.runningHandles.clear();
    this.activeJobIds.clear();
    this.jobs = [];
    this.executions = [];
    this.telemetry = [];
    this.recentAlerts = [];
    this.engineStartedAtMs = Date.now();
    this.workers = [];
    this.initWorkers(this.maxWorkers);
    this.seedInitialSyntheticState();
    this.emit();
  }

  // --- Read / Query Getters ---

  public getJobs(): Job[] {
    return [...this.jobs];
  }

  public getQueueOrderedJobs(): Job[] {
    return [...this.jobs].sort((a, b) => {
      const rank = (s: Job['status']) =>
        s === 'RUNNING' ? 0 : s === 'QUEUED' ? 1 : s === 'RETRYING' ? 2 : s === 'SCHEDULED' ? 3 : 4;
      const statusDiff = rank(a.status) - rank(b.status);
      if (statusDiff !== 0) return statusDiff;
      return compareJobsByPriorityAndFifo(a, b);
    });
  }

  public getJobById(id: string): Job | undefined {
    return this.jobs.find((j) => j.id === id);
  }

  public getExecutions(jobId?: string): JobExecution[] {
    if (jobId) {
      return this.executions.filter((e) => e.jobId === jobId);
    }
    return [...this.executions];
  }

  public getWorkers(): WorkerSnapshot[] {
    this.recomputeWorkerUtilisation();
    return this.workers.map((w) => ({ ...w }));
  }

  public getMaxWorkers(): number {
    return this.maxWorkers;
  }

  public getRetryPolicies(): RetryPolicy[] {
    return this.retryPolicies.map((p) => ({ ...p }));
  }

  public getTelemetry(): TelemetryPoint[] {
    return [...this.telemetry];
  }

  public getRecentAlerts() {
    return [...this.recentAlerts];
  }

  public getMetrics(): DashboardMetrics {
    let successfulJobs = 0;
    let runningJobs = 0;
    let pendingJobs = 0;
    let scheduledJobs = 0;
    let failedJobs = 0;
    let retryingJobs = 0;
    let cancelledJobs = 0;

    for (const j of this.jobs) {
      switch (j.status) {
        case 'COMPLETED':
          successfulJobs++;
          break;
        case 'RUNNING':
          runningJobs++;
          break;
        case 'QUEUED':
          pendingJobs++;
          break;
        case 'SCHEDULED':
          scheduledJobs++;
          break;
        case 'FAILED':
          failedJobs++;
          break;
        case 'RETRYING':
          retryingJobs++;
          break;
        case 'CANCELLED':
          cancelledJobs++;
          break;
      }
    }

    const finishedExecutions = this.executions.filter((e) => e.durationMs !== null);
    const averageExecutionTimeMs =
      finishedExecutions.length > 0
        ? Math.round(
            finishedExecutions.reduce((sum, e) => sum + (e.durationMs ?? 0), 0) /
              finishedExecutions.length
          )
        : 0;

    const terminalTotal = successfulJobs + failedJobs;
    const successRate =
      terminalTotal > 0 ? Number(((successfulJobs / terminalTotal) * 100).toFixed(1)) : 100;

    const activeWorkerThreads = this.workers.filter((w) => w.state === 'BUSY').length;
    const workerUtilisationPercent =
      this.workers.length > 0
        ? Math.round((activeWorkerThreads / this.workers.length) * 100)
        : 0;

    return {
      totalJobs: this.jobs.length,
      successfulJobs,
      runningJobs,
      pendingJobs,
      scheduledJobs,
      failedJobs,
      retryingJobs,
      cancelledJobs,
      successRate,
      averageExecutionTimeMs,
      activeWorkerThreads,
      maxWorkerThreads: this.maxWorkers,
      workerUtilisationPercent,
      totalExecutions: this.executions.length,
    };
  }
}

/**
 * Reproducible in-browser benchmark comparing Sequential (1 worker) vs Concurrent (N workers)
 * over identical deterministic synthetic async workloads using high-resolution performance.now().
 */
export async function runSyntheticBenchmark(
  jobCount = 12,
  perJobWorkloadMs = 120,
  workerCount = 4,
  onProgress?: (phase: 'sequential' | 'concurrent', completed: number, total: number) => void
): Promise<BenchmarkRunResult> {
  const deterministicWork = (index: number) =>
    new Promise<number>((resolve) => {
      // Deterministic variance (+0, +10, +20, +30 ms) so runs are reproducible
      const dur = perJobWorkloadMs + (index % 4) * 10;
      const t0 = performance.now();
      setTimeout(() => {
        // Light deterministic CPU hash work
        let acc = 0;
        for (let k = 0; k < 2500; k++) {
          acc = (acc * 31 + k + index) % 1000003;
        }
        void acc;
        resolve(performance.now() - t0);
      }, dur);
    });

  // Phase 1: Sequential (1 worker)
  const seqStart = performance.now();
  const seqDurations: number[] = [];
  for (let i = 0; i < jobCount; i++) {
    const d = await deterministicWork(i);
    seqDurations.push(d);
    onProgress?.('sequential', i + 1, jobCount);
  }
  const sequentialTotalMs = Math.round(performance.now() - seqStart);

  // Phase 2: Concurrent (bounded pool of workerCount)
  const concStart = performance.now();
  const concDurations: number[] = [];
  let cursor = 0;
  let completed = 0;

  const workerLoop = async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= jobCount) break;
      const d = await deterministicWork(idx);
      concDurations.push(d);
      completed++;
      onProgress?.('concurrent', completed, jobCount);
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => workerLoop()));
  const concurrentTotalMs = Math.round(performance.now() - concStart);

  const totalConcurrentBusyMs = concDurations.reduce((a, b) => a + b, 0);
  const seqAvg = Math.round(seqDurations.reduce((a, b) => a + b, 0) / jobCount);
  const concAvg = Math.round(totalConcurrentBusyMs / jobCount);
  const workerUtilisation = Math.min(
    100,
    Math.round((totalConcurrentBusyMs / (concurrentTotalMs * workerCount)) * 100)
  );

  return {
    id: `bench-${Date.now()}`,
    ranAt: new Date().toISOString(),
    jobCount,
    perJobWorkloadMs,
    workerCount,
    sequentialTotalMs,
    concurrentTotalMs,
    sequentialThroughput: Number(((jobCount / sequentialTotalMs) * 1000).toFixed(2)),
    concurrentThroughput: Number(((jobCount / concurrentTotalMs) * 1000).toFixed(2)),
    sequentialAvgDurationMs: seqAvg,
    concurrentAvgDurationMs: concAvg,
    speedupFactor: Number((sequentialTotalMs / Math.max(1, concurrentTotalMs)).toFixed(2)),
    concurrentWorkerUtilisation: workerUtilisation,
    environment: `Browser JS Event Loop · ${navigator.hardwareConcurrency || 4} logical cores · Deterministic ${perJobWorkloadMs}ms synthetic tasks`,
  };
}

export const demoEngine = new DemoExecutionEngine();
