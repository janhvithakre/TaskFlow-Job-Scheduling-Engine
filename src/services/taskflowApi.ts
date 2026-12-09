import { demoEngine } from '../engine/demoExecutionEngine';
import {
  CreateJobPayload,
  DashboardMetrics,
  DemoScenarioId,
  Job,
  JobExecution,
  RetryPolicy,
  WorkerSnapshot,
} from '../types/taskflow';

export interface BackendConnectionStatus {
  mode: 'LIVE_JAVA_BACKEND' | 'FRONTEND_DEMO_MODE';
  baseUrl: string | null;
  checkedAt: string;
  details: string;
}

const configuredBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

let currentConnectionStatus: BackendConnectionStatus = {
  mode: 'FRONTEND_DEMO_MODE',
  baseUrl: configuredBaseUrl || null,
  checkedAt: new Date().toISOString(),
  details: configuredBaseUrl
    ? `Checking Java Spring Boot backend at ${configuredBaseUrl}...`
    : 'No VITE_API_BASE_URL configured — running deterministic Frontend Demonstration Mode.',
};

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${configuredBaseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let message = `HTTP ${res.status} ${res.statusText}`;
    try {
      const errBody = await res.json();
      if (errBody?.message) message = errBody.message;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function probeBackendHealth(): Promise<BackendConnectionStatus> {
  if (!configuredBaseUrl) {
    currentConnectionStatus = {
      mode: 'FRONTEND_DEMO_MODE',
      baseUrl: null,
      checkedAt: new Date().toISOString(),
      details: 'Preview running in Frontend Demonstration Mode with deterministic synthetic workloads. Complete Java 21 / Spring Boot 3.x source is included in /backend.',
    };
    return currentConnectionStatus;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${configuredBaseUrl}/api/health`, { signal: controller.signal });
    if (res.ok) {
      currentConnectionStatus = {
        mode: 'LIVE_JAVA_BACKEND',
        baseUrl: configuredBaseUrl,
        checkedAt: new Date().toISOString(),
        details: `Connected to live Java Spring Boot backend at ${configuredBaseUrl}`,
      };
      return currentConnectionStatus;
    }
  } catch {
    // The returned connection status below makes demo fallback explicit in the UI.
  } finally {
    clearTimeout(timeout);
  }

  currentConnectionStatus = {
    mode: 'FRONTEND_DEMO_MODE',
    baseUrl: configuredBaseUrl,
    checkedAt: new Date().toISOString(),
    details: `Java backend unreachable at ${configuredBaseUrl} — active fallback to Frontend Demonstration Mode.`,
  };
  return currentConnectionStatus;
}

export function getConnectionStatus(): BackendConnectionStatus {
  return currentConnectionStatus;
}

/**
 * Unified API facade used by UI components and the interactive API Documentation explorer.
 * Routes to real Java Spring Boot REST endpoints when reachable, otherwise executes against
 * the deterministic Frontend Demonstration Engine.
 */
export const taskflowApi = {
  async health(): Promise<Record<string, unknown>> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson('/api/health');
    }
    const m = demoEngine.getMetrics();
    return {
      status: 'UP',
      mode: 'FRONTEND_DEMO_MODE',
      service: 'taskflow-execution-engine',
      timestamp: new Date().toISOString(),
      activeWorkers: m.activeWorkerThreads,
      maxWorkers: m.maxWorkerThreads,
      queuedJobs: m.pendingJobs,
    };
  },

  async listJobs(params?: {
    status?: string;
    priority?: string;
    search?: string;
    page?: number;
    size?: number;
  }): Promise<Job[]> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      const qs = new URLSearchParams();
      if (params?.status) qs.set('status', params.status);
      if (params?.priority) qs.set('priority', params.priority);
      if (params?.search) qs.set('search', params.search);
      qs.set('page', String(params?.page ?? 0));
      qs.set('size', String(params?.size ?? 100));
      const data = await fetchJson<{ content?: Job[] } | Job[]>(`/api/jobs?${qs.toString()}`);
      return Array.isArray(data) ? data : data.content ?? [];
    }
    let list = demoEngine.getQueueOrderedJobs();
    if (params?.status && params.status !== 'ALL') {
      list = list.filter((j) => j.status === params.status);
    }
    if (params?.priority && params.priority !== 'ALL') {
      list = list.filter((j) => j.priority === params.priority);
    }
    if (params?.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (j) =>
          j.name.toLowerCase().includes(q) ||
          j.id.toLowerCase().includes(q) ||
          j.jobType.toLowerCase().includes(q)
      );
    }
    return list;
  },

  async getJob(id: string): Promise<Job> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson(`/api/jobs/${encodeURIComponent(id)}`);
    }
    const found = demoEngine.getJobById(id);
    if (!found) throw new Error(`404 Not Found: Job ${id} does not exist.`);
    return found;
  },

  async createJob(payload: CreateJobPayload): Promise<Job> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson('/api/jobs', { method: 'POST', body: JSON.stringify(payload) });
    }
    return demoEngine.createJob(payload);
  },

  async cancelJob(id: string): Promise<Job> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson(`/api/jobs/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
    }
    return demoEngine.cancelJob(id);
  },

  async retryJob(id: string): Promise<Job> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson(`/api/jobs/${encodeURIComponent(id)}/retry`, { method: 'POST' });
    }
    return demoEngine.retryJob(id);
  },

  async getJobExecutions(id: string): Promise<JobExecution[]> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson(`/api/jobs/${encodeURIComponent(id)}/executions`);
    }
    return demoEngine.getExecutions(id);
  },

  async listExecutions(): Promise<JobExecution[]> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      const data = await fetchJson<{ content?: JobExecution[] } | JobExecution[]>('/api/executions?size=100');
      return Array.isArray(data) ? data : data.content ?? [];
    }
    return demoEngine.getExecutions();
  },

  async getMetrics(): Promise<DashboardMetrics> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson('/api/metrics');
    }
    return demoEngine.getMetrics();
  },

  async getWorkers(): Promise<WorkerSnapshot[]> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson('/api/workers');
    }
    return demoEngine.getWorkers();
  },

  async seedDemo(scenario: DemoScenarioId): Promise<Job[]> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson('/api/demo/seed', {
        method: 'POST',
        body: JSON.stringify({ scenario }),
      });
    }
    return demoEngine.runDemoScenario(scenario);
  },

  async listRetryPolicies(): Promise<RetryPolicy[]> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson('/api/retry-policies');
    }
    return demoEngine.getRetryPolicies();
  },

  async updateRetryPolicy(policy: RetryPolicy): Promise<RetryPolicy> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson(`/api/retry-policies/${encodeURIComponent(policy.id)}`, {
        method: 'PUT',
        body: JSON.stringify(policy),
      });
    }
    demoEngine.updateRetryPolicy(policy);
    return policy;
  },

  async runScheduledJobNow(id: string): Promise<Job> {
    if (currentConnectionStatus.mode === 'LIVE_JAVA_BACKEND') {
      return fetchJson(`/api/jobs/${encodeURIComponent(id)}/run-now`, { method: 'POST' });
    }
    return demoEngine.triggerScheduledNow(id);
  },
};
