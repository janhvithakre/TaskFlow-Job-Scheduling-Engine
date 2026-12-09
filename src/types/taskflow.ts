export type JobPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type JobStatus =
  | 'SCHEDULED'
  | 'QUEUED'
  | 'RUNNING'
  | 'RETRYING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type JobType =
  | 'REPORT_GENERATION'
  | 'DATA_PROCESSING'
  | 'FILE_VALIDATION'
  | 'NOTIFICATION_SIMULATION'
  | 'SYSTEM_HEALTH_CHECK';

export type ExecutionStatus = 'RUNNING' | 'SUCCESS' | 'FAILED' | 'TIMED_OUT' | 'INTERRUPTED';

export type NavPageId =
  | 'overview'
  | 'create-job'
  | 'job-queue'
  | 'scheduled-jobs'
  | 'execution-history'
  | 'failed-jobs'
  | 'worker-monitoring'
  | 'retry-policies'
  | 'performance-analytics'
  | 'api-documentation'
  | 'about-project';

export interface RetryPolicy {
  id: string;
  name: string;
  description: string;
  maxRetries: number;
  baseDelayMs: number;
  backoffMultiplier: number;
  maxDelayMs: number;
  defaultPolicy: boolean;
}

export interface Job {
  id: string;
  sequenceNumber: number;
  name: string;
  description: string;
  jobType: JobType;
  priority: JobPriority;
  status: JobStatus;
  scheduledAt: string;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  nextRetryAt: string | null;
  retryCount: number;
  maxRetries: number;
  retryDelayMs: number;
  backoffMultiplier: number;
  maxRetryDelayMs: number;
  timeoutMs: number;
  executionDurationMs: number | null;
  lastError: string | null;
  assignedWorker: string | null;
  retryPolicyId: string | null;
  /** Demo-only deterministic simulation parameters (ignored by real production payloads) */
  simulatedDurationMs?: number;
  simulatedFailAttempts?: number;
  scenarioTag?: string;
}

export interface JobExecution {
  id: string;
  jobId: string;
  jobName: string;
  jobType: JobType;
  priority: JobPriority;
  attemptNumber: number;
  workerThread: string;
  status: ExecutionStatus;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
  errorMessage: string | null;
  outputSummary: string | null;
}

export interface WorkerSnapshot {
  workerId: string;
  threadName: string;
  state: 'IDLE' | 'BUSY';
  currentJobId: string | null;
  currentJobName: string | null;
  currentJobPriority: JobPriority | null;
  currentJobStartedAt: string | null;
  jobsCompleted: number;
  jobsFailed: number;
  totalBusyTimeMs: number;
  utilisationPercent: number;
}

export interface TelemetryPoint {
  timestamp: string;
  timeLabel: string;
  queueDepth: number;
  runningCount: number;
  completedTotal: number;
  failedTotal: number;
  avgDurationMs: number;
  workerUtilisation: number;
}

export interface DashboardMetrics {
  totalJobs: number;
  successfulJobs: number;
  runningJobs: number;
  pendingJobs: number;
  scheduledJobs: number;
  failedJobs: number;
  retryingJobs: number;
  cancelledJobs: number;
  successRate: number;
  averageExecutionTimeMs: number;
  activeWorkerThreads: number;
  maxWorkerThreads: number;
  workerUtilisationPercent: number;
  totalExecutions: number;
}

export interface CreateJobPayload {
  name: string;
  description: string;
  jobType: JobType;
  priority: JobPriority;
  scheduledAt?: string;
  maxRetries: number;
  retryDelayMs: number;
  backoffMultiplier?: number;
  maxRetryDelayMs?: number;
  timeoutMs: number;
  retryPolicyId?: string;
  simulatedDurationMs?: number;
  simulatedFailAttempts?: number;
  scenarioTag?: string;
}

export type DemoScenarioId = 'ecommerce-orders' | 'payment-recovery' | 'batch-processing';

export interface BenchmarkRunResult {
  id: string;
  ranAt: string;
  jobCount: number;
  perJobWorkloadMs: number;
  workerCount: number;
  sequentialTotalMs: number;
  concurrentTotalMs: number;
  sequentialThroughput: number;
  concurrentThroughput: number;
  sequentialAvgDurationMs: number;
  concurrentAvgDurationMs: number;
  speedupFactor: number;
  concurrentWorkerUtilisation: number;
  environment: string;
}

export const JOB_TYPE_METADATA: Record<
  JobType,
  { label: string; shortLabel: string; summary: string; defaultDurationMs: number }
> = {
  REPORT_GENERATION: {
    label: 'Report Generation',
    shortLabel: 'Report',
    summary: 'Aggregates synthetic tabular records into deterministic summary datasets.',
    defaultDurationMs: 1450,
  },
  DATA_PROCESSING: {
    label: 'Data Processing',
    shortLabel: 'Data Pipeline',
    summary: 'Runs deterministic batch transformations and checksum verification over synthetic chunks.',
    defaultDurationMs: 1850,
  },
  FILE_VALIDATION: {
    label: 'File Validation',
    shortLabel: 'Validation',
    summary: 'Validates schema headers, row counts, and SHA-256 digests on synthetic payloads.',
    defaultDurationMs: 950,
  },
  NOTIFICATION_SIMULATION: {
    label: 'Notification Simulation',
    shortLabel: 'Notification',
    summary: 'Simulates structured outbound webhook and email dispatch with retryable failure injection.',
    defaultDurationMs: 800,
  },
  SYSTEM_HEALTH_CHECK: {
    label: 'System Health Check',
    shortLabel: 'Health Check',
    summary: 'Probes queue latency, worker pool saturation, and database connection readiness.',
    defaultDurationMs: 650,
  },
};

export const PRIORITY_WEIGHT: Record<JobPriority, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};
