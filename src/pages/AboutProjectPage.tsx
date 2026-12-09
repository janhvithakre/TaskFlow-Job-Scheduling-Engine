import React from 'react';
import { CheckCircle2, FileCode2, ShieldAlert, ShieldCheck } from 'lucide-react';

export const AboutProjectPage: React.FC = () => {
  return (
    <div className="space-y-6 max-w-5xl">
      {/* Project Header */}
      <section className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white text-balance">
          TaskFlow — Fault-Tolerant Job Scheduling &amp; Execution Engine
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Schedule intelligently. Execute reliably. Recover automatically. TaskFlow is a portfolio-grade Java 21 / Spring Boot 3.x execution engine paired with a React + TypeScript observability console. It demonstrates concurrent priority queuing, bounded thread-pool execution, deterministic exponential backoff recovery, persistent JPA state transitions, restart recovery, and automated JUnit 5 verification.
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-slate-500 dark:text-slate-400 pt-1">
          <span>Java 21 · Spring Boot 3.3</span>
          <span aria-hidden="true">·</span>
          <span>Spring Data JPA · MySQL &amp; H2</span>
          <span aria-hidden="true">·</span>
          <span>React 19 · TypeScript · Recharts</span>
          <span aria-hidden="true">·</span>
          <span>JUnit 5 · Mockito · Docker · GitHub Actions</span>
        </div>
      </section>

      {/* Clean Custom SVG Architecture Diagram */}
      <section className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            System Architecture
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Single-instance concurrent Java backend with persistent relational storage and REST observability
          </p>
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 880 260"
            className="w-full min-w-[680px] h-auto"
            role="img"
            aria-label="TaskFlow system architecture diagram"
          >
            {/* Client Box */}
            <rect x="16" y="75" width="150" height="110" rx="8" className="fill-slate-50 dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700" strokeWidth="1.5" />
            <text x="91" y="108" textAnchor="middle" className="fill-slate-900 dark:fill-white text-[12px] font-semibold">React + TS Console</text>
            <text x="91" y="128" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px]">Vercel SPA Frontend</text>
            <text x="91" y="148" textAnchor="middle" className="fill-blue-600 dark:fill-cyan-400 text-[10px] font-mono">REST / JSON</text>

            {/* Arrow 1 */}
            <line x1="166" y1="130" x2="206" y2="130" className="stroke-blue-600 dark:stroke-cyan-400" strokeWidth="1.8" />
            <polygon points="206,125 216,130 206,135" className="fill-blue-600 dark:fill-cyan-400" />

            {/* API & Security Box */}
            <rect x="218" y="55" width="165" height="150" rx="8" className="fill-slate-50 dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700" strokeWidth="1.5" />
            <text x="300" y="84" textAnchor="middle" className="fill-slate-900 dark:fill-white text-[12px] font-semibold">Spring Boot REST API</text>
            <text x="300" y="106" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px]">RateLimitFilter (120/min)</text>
            <text x="300" y="124" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px]">Jakarta Bean Validation</text>
            <text x="300" y="142" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px]">GlobalExceptionHandler</text>
            <text x="300" y="164" textAnchor="middle" className="fill-blue-600 dark:fill-cyan-400 text-[10px] font-mono">/api/jobs · /api/metrics</text>

            {/* Arrow 2 */}
            <line x1="383" y1="130" x2="423" y2="130" className="stroke-blue-600 dark:stroke-cyan-400" strokeWidth="1.8" />
            <polygon points="423,125 433,130 423,135" className="fill-blue-600 dark:fill-cyan-400" />

            {/* Core Engine Box */}
            <rect x="435" y="24" width="225" height="212" rx="8" className="fill-blue-50/60 dark:fill-blue-950/30 stroke-blue-500/60 dark:stroke-cyan-500/50" strokeWidth="1.5" />
            <text x="547" y="50" textAnchor="middle" className="fill-slate-900 dark:fill-white text-[12px] font-semibold">Java Execution Engine</text>
            <rect x="453" y="64" width="189" height="42" rx="6" className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700" strokeWidth="1" />
            <text x="547" y="82" textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[10px] font-mono">PriorityBlockingQueue</text>
            <text x="547" y="96" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[9.5px]">Priority + FIFO Tie-Breaker</text>

            <rect x="453" y="118" width="189" height="42" rx="6" className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700" strokeWidth="1" />
            <text x="547" y="136" textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[10px] font-mono">Bounded ExecutorService</text>
            <text x="547" y="150" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[9.5px]">Safe Allowlisted Handlers + Timeout</text>

            <rect x="453" y="172" width="189" height="46" rx="6" className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700" strokeWidth="1" />
            <text x="547" y="191" textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[10px] font-mono">ScheduledExecutorService</text>
            <text x="547" y="206" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[9.5px]">Delayed Jobs · Exponential Backoff</text>

            {/* Arrow 3 */}
            <line x1="660" y1="130" x2="700" y2="130" className="stroke-blue-600 dark:stroke-cyan-400" strokeWidth="1.8" />
            <polygon points="700,125 710,130 700,135" className="fill-blue-600 dark:fill-cyan-400" />

            {/* Persistence Box */}
            <rect x="712" y="55" width="152" height="150" rx="8" className="fill-slate-50 dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700" strokeWidth="1.5" />
            <text x="788" y="84" textAnchor="middle" className="fill-slate-900 dark:fill-white text-[12px] font-semibold">Spring Data JPA</text>
            <text x="788" y="108" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px]">MySQL 8 (Production)</text>
            <text x="788" y="126" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px]">H2 (Tests &amp; Local Demo)</text>
            <text x="788" y="152" textAnchor="middle" className="fill-blue-600 dark:fill-cyan-400 text-[10px] font-mono">Job · JobExecution</text>
            <text x="788" y="168" textAnchor="middle" className="fill-blue-600 dark:fill-cyan-400 text-[10px] font-mono">RetryPolicy</text>
          </svg>
        </div>

        {/* Job Lifecycle Strip */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Validated Job State Machine
          </div>
          <div className="font-mono text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-900 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto whitespace-nowrap">
            SCHEDULED → QUEUED → RUNNING → COMPLETED | RETRYING (backoff) → QUEUED | FAILED (retries exhausted) | CANCELLED
          </div>
        </div>
      </section>

      {/* Honest Engineering Scope & Security */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <ShieldAlert className="w-4 h-4" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Documented Architectural Limitations
            </h3>
          </div>
          <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2.5 leading-relaxed">
            <li>
              <strong>Single-Instance Scope:</strong> Duplicate execution locking uses an in-JVM <code className="font-mono">ConcurrentHashMap</code> and in-memory <code className="font-mono">PriorityBlockingQueue</code>. Horizontal multi-node scaling requires external distributed coordination (e.g., PostgreSQL <code className="font-mono">SKIP LOCKED</code>, Redis Streams, or Kafka).
            </li>
            <li>
              <strong>At-Least-Once Execution:</strong> Jobs interrupted mid-flight by a sudden JVM crash are recovered back to <code className="font-mono">QUEUED</code> on startup. Handlers must therefore be designed to be idempotent; TaskFlow does not falsely claim distributed exactly-once guarantees.
            </li>
            <li>
              <strong>Preview Demonstration Mode:</strong> Because browser sandboxes do not run a JVM, this live preview executes a faithful TypeScript simulation of the queue, worker pool, and backoff logic while shipping the full Java 21 Spring Boot source in <code className="font-mono">/backend</code>.
            </li>
          </ul>
        </section>

        <section className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-blue-600 dark:text-cyan-400">
            <ShieldCheck className="w-4 h-4" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Security &amp; Resource Protection
            </h3>
          </div>
          <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2.5 leading-relaxed">
            <li>
              <strong>Zero Arbitrary Code Execution:</strong> Only five statically compiled, allowlisted Java <code className="font-mono">JobExecutionHandler</code> implementations can run.
            </li>
            <li>
              <strong>Abuse &amp; DoS Mitigation:</strong> Per-client fixed-window <code className="font-mono">RateLimitFilter</code>, bounded worker thread pool, active job quota cap, and interrupt-based timeout cancellation (<code className="font-mono">Future.get(timeout)</code>).
            </li>
            <li>
              <strong>Secrets &amp; CORS Hygiene:</strong> Database credentials, port bindings, and allowed CORS origins are injected exclusively via environment variables—zero hardcoded secrets.
            </li>
          </ul>
        </section>
      </div>

      {/* Automated Testing Catalog */}
      <section className="p-6 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center gap-2">
          <FileCode2 className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Automated JUnit 5 &amp; Mockito Test Suite (<code className="font-mono">/backend/src/test</code>)
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Execute locally with <code className="font-mono">cd backend &amp;&amp; mvn test</code> or via GitHub Actions CI. No test results are fabricated in this UI.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {[
            { file: 'PrioritizedJobTaskTest.java', covers: 'CRITICAL > HIGH > MEDIUM > LOW ordering & deterministic FIFO sequence tie-breaking' },
            { file: 'BackoffCalculatorTest.java', covers: 'Exponential delay progression, multiplier math, and maximum delay capping' },
            { file: 'JobExecutionEngineTest.java', covers: 'Bounded concurrency cap, duplicate prevention, retry limits, timeout, failure & restart recovery' },
            { file: 'JobServiceTest.java', covers: 'Mockito unit tests for creation, state transition guards, cancellation, manual retry, and job quota' },
            { file: 'JobControllerIntegrationTest.java', covers: 'SpringBootTest + MockMvc + H2 for all REST endpoints, Bean Validation 400s, 404s, pagination & demo seed' },
          ].map((t) => (
            <div
              key={t.file}
              className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1"
            >
              <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-900 dark:text-white">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                {t.file}
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{t.covers}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
