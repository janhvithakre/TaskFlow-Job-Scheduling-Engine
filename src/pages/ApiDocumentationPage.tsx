import React, { useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import { taskflowApi } from '../services/taskflowApi';
import { Job } from '../types/taskflow';

interface ApiDocumentationPageProps {
  sampleJob: Job | undefined;
}

interface EndpointSpec {
  id: string;
  method: 'GET' | 'POST' | 'PUT';
  path: string;
  summary: string;
  statusCodes: string;
  requestBody?: string;
  curl: string;
  execute: (sampleJobId: string) => Promise<unknown>;
}

const ENDPOINTS: EndpointSpec[] = [
  {
    id: 'health',
    method: 'GET',
    path: '/api/health',
    summary: 'Returns service health, active worker pool counts, and queued job depth.',
    statusCodes: '200 OK',
    curl: 'curl -s http://localhost:8080/api/health',
    execute: () => taskflowApi.health(),
  },
  {
    id: 'list-jobs',
    method: 'GET',
    path: '/api/jobs',
    summary: 'Lists jobs with pagination (?page=0&size=20), status, priority, and search filters.',
    statusCodes: '200 OK',
    curl: 'curl -s "http://localhost:8080/api/jobs?status=QUEUED&priority=HIGH&page=0&size=20"',
    execute: () => taskflowApi.listJobs(),
  },
  {
    id: 'create-job',
    method: 'POST',
    path: '/api/jobs',
    summary: 'Creates and validates a new job with a safe predefined handler and enqueues or schedules it.',
    statusCodes: '201 Created · 400 Bad Request · 429 Too Many Requests',
    requestBody: JSON.stringify(
      {
        name: 'API Explorer Health Check',
        description: 'Submitted directly from the interactive API Documentation view.',
        jobType: 'SYSTEM_HEALTH_CHECK',
        priority: 'HIGH',
        maxRetries: 2,
        retryDelayMs: 1000,
        timeoutMs: 10000,
      },
      null,
      2
    ),
    curl: `curl -X POST http://localhost:8080/api/jobs \\
  -H "Content-Type: application/json" \\
  -d '{"name":"Daily Report","jobType":"REPORT_GENERATION","priority":"HIGH","maxRetries":3,"retryDelayMs":1000,"timeoutMs":15000}'`,
    execute: () =>
      taskflowApi.createJob({
        name: 'API Explorer Health Check',
        description: 'Submitted directly from the interactive API Documentation view.',
        jobType: 'SYSTEM_HEALTH_CHECK',
        priority: 'HIGH',
        maxRetries: 2,
        retryDelayMs: 1000,
        timeoutMs: 10000,
      }),
  },
  {
    id: 'get-job',
    method: 'GET',
    path: '/api/jobs/{id}',
    summary: 'Fetches complete metadata, priority, retry counters, and last error for a single job.',
    statusCodes: '200 OK · 404 Not Found',
    curl: 'curl -s http://localhost:8080/api/jobs/{id}',
    execute: (id) => taskflowApi.getJob(id),
  },
  {
    id: 'job-executions',
    method: 'GET',
    path: '/api/jobs/{id}/executions',
    summary: 'Returns ordered persistent execution attempt history for a specific job.',
    statusCodes: '200 OK · 404 Not Found',
    curl: 'curl -s http://localhost:8080/api/jobs/{id}/executions',
    execute: (id) => taskflowApi.getJobExecutions(id),
  },
  {
    id: 'list-executions',
    method: 'GET',
    path: '/api/executions',
    summary: 'Lists the most recent persistent execution records with pagination (?page=0&size=100).',
    statusCodes: '200 OK',
    curl: 'curl -s "http://localhost:8080/api/executions?page=0&size=100"',
    execute: () => taskflowApi.listExecutions(),
  },
  {
    id: 'cancel-job',
    method: 'POST',
    path: '/api/jobs/{id}/cancel',
    summary: 'Cancels a SCHEDULED, QUEUED, or RETRYING job safely.',
    statusCodes: '200 OK · 404 Not Found · 409 Conflict',
    curl: 'curl -X POST http://localhost:8080/api/jobs/{id}/cancel',
    execute: async (id) => {
      try {
        return await taskflowApi.cancelJob(id);
      } catch (err) {
        return { error: 'INVALID_STATE', message: err instanceof Error ? err.message : 'Cannot cancel job in terminal state.' };
      }
    },
  },
  {
    id: 'retry-job',
    method: 'POST',
    path: '/api/jobs/{id}/retry',
    summary: 'Manually re-enqueues a FAILED or CANCELLED job, resetting retry counters.',
    statusCodes: '200 OK · 404 Not Found · 409 Conflict',
    curl: 'curl -X POST http://localhost:8080/api/jobs/{id}/retry',
    execute: async (id) => {
      try {
        return await taskflowApi.retryJob(id);
      } catch (err) {
        return { error: 'INVALID_STATE', message: err instanceof Error ? err.message : 'Only FAILED or CANCELLED jobs can be retried.' };
      }
    },
  },
  {
    id: 'run-now',
    method: 'POST',
    path: '/api/jobs/{id}/run-now',
    summary: 'Promotes a SCHEDULED job to the immediate priority queue.',
    statusCodes: '200 OK · 404 Not Found · 409 Conflict',
    curl: 'curl -X POST http://localhost:8080/api/jobs/{id}/run-now',
    execute: async (id) => {
      try {
        return await taskflowApi.runScheduledJobNow(id);
      } catch (err) {
        return { error: 'INVALID_STATE', message: err instanceof Error ? err.message : 'Only SCHEDULED jobs can be started immediately.' };
      }
    },
  },
  {
    id: 'metrics',
    method: 'GET',
    path: '/api/metrics',
    summary: 'Dynamically calculates job counts, success rate, average duration, and worker load.',
    statusCodes: '200 OK',
    curl: 'curl -s http://localhost:8080/api/metrics',
    execute: () => taskflowApi.getMetrics(),
  },
  {
    id: 'workers',
    method: 'GET',
    path: '/api/workers',
    summary: 'Returns live bounded worker pool threads, assigned jobs, and utilisation statistics.',
    statusCodes: '200 OK',
    curl: 'curl -s http://localhost:8080/api/workers',
    execute: () => taskflowApi.getWorkers(),
  },
  {
    id: 'retry-policies',
    method: 'GET',
    path: '/api/retry-policies',
    summary: 'Lists the persisted retry policies available to job creation and retry configuration.',
    statusCodes: '200 OK',
    curl: 'curl -s http://localhost:8080/api/retry-policies',
    execute: () => taskflowApi.listRetryPolicies(),
  },
  {
    id: 'update-retry-policy',
    method: 'PUT',
    path: '/api/retry-policies/{id}',
    summary: 'Updates retry parameters on an existing retry policy.',
    statusCodes: '200 OK · 404 Not Found',
    requestBody: JSON.stringify(
      { maxRetries: 3, baseDelayMs: 1000, backoffMultiplier: 2, maxDelayMs: 16000, defaultPolicy: true },
      null,
      2
    ),
    curl: 'curl -X PUT http://localhost:8080/api/retry-policies/{id} -H "Content-Type: application/json"',
    execute: async () => {
      const policies = await taskflowApi.listRetryPolicies();
      if (policies.length === 0) return { error: 'NOT_FOUND', message: 'No retry policies are configured.' };
      return taskflowApi.updateRetryPolicy(policies[0]);
    },
  },
  {
    id: 'demo-seed',
    method: 'POST',
    path: '/api/demo/seed',
    summary: 'Triggers a deterministic synthetic demonstration scenario (ecommerce-orders, payment-recovery, batch-processing).',
    statusCodes: '201 Created · 400 Bad Request',
    requestBody: JSON.stringify({ scenario: 'ecommerce-orders' }, null, 2),
    curl: `curl -X POST http://localhost:8080/api/demo/seed -H "Content-Type: application/json" -d '{"scenario":"ecommerce-orders"}'`,
    execute: () => taskflowApi.seedDemo('ecommerce-orders'),
  },
];

export const ApiDocumentationPage: React.FC<ApiDocumentationPageProps> = ({ sampleJob }) => {
  const [activeId, setActiveId] = useState<string>(ENDPOINTS[0].id);
  const [responseOutput, setResponseOutput] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const active = ENDPOINTS.find((e) => e.id === activeId) ?? ENDPOINTS[0];
  const sampleId = sampleJob?.id ?? 'job-1001';

  const handleTry = async () => {
    setLoading(true);
    try {
      const res = await active.execute(sampleId);
      setResponseOutput(JSON.stringify(res, null, 2));
    } catch (err) {
      setResponseOutput(
        JSON.stringify(
          { error: 'REQUEST_FAILED', message: err instanceof Error ? err.message : 'Unexpected error' },
          null,
          2
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    try {
      navigator.clipboard?.writeText(text).catch(() => {});
    } catch {
      // Ignore clipboard restrictions inside sandboxed iframes
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Endpoint Index */}
      <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            REST API Endpoints
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Spring Boot 3.x controllers with structured JSON errors
          </p>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {ENDPOINTS.map((ep) => {
            const selected = ep.id === activeId;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => {
                  setActiveId(ep.id);
                  setResponseOutput(null);
                }}
                className={`w-full text-left px-4 py-3 flex items-center gap-3 text-xs transition-colors cursor-pointer ${
                  selected
                    ? 'bg-blue-50/80 dark:bg-blue-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <span
                  className={`font-mono font-semibold w-10 shrink-0 ${
                    ep.method === 'GET'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-blue-700 dark:text-cyan-400'
                  }`}
                >
                  {ep.method}
                </span>
                <span className="font-mono text-slate-800 dark:text-slate-200 truncate">
                  {ep.path}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Endpoint Inspector */}
      <div className="lg:col-span-2 p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-sm">
              <span
                className={`font-semibold ${
                  active.method === 'GET'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-blue-700 dark:text-cyan-400'
                }`}
              >
                {active.method}
              </span>
              <span className="font-semibold text-slate-900 dark:text-white">{active.path}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">{active.summary}</p>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              HTTP Status: {active.statusCodes}
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleTry}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            {loading ? 'Executing...' : 'Try Endpoint'}
          </button>
        </div>

        {active.requestBody && (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Sample Request Body
            </div>
            <pre className="p-3.5 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
              {active.requestBody}
            </pre>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              cURL Example
            </span>
            <button
              type="button"
              onClick={() => handleCopy(active.curl.replace('{id}', sampleId), active.id)}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              {copiedId === active.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId === active.id ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="p-3.5 rounded-lg bg-slate-950 text-cyan-200 text-xs font-mono overflow-x-auto">
            {active.curl.replace('{id}', sampleId)}
          </pre>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Live Response Output {active.path.includes('{id}') ? `(using ${sampleId})` : ''}
            </span>
          </div>
          {responseOutput ? (
            <pre className="p-4 rounded-lg bg-slate-950 text-emerald-300 text-xs font-mono overflow-auto max-h-80">
              {responseOutput}
            </pre>
          ) : (
            <div className="p-5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              Click <strong>Try Endpoint</strong> to invoke this route against the active engine and inspect the live JSON payload.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
