# TaskFlow System Architecture

## 1. Design Overview

TaskFlow separates API ingestion, scheduling/queuing, concurrent execution, and relational persistence into cleanly decoupled layers following object-oriented design principles:

```text
[ React + TypeScript Dashboard (Vercel) ]
                   |  HTTPS / JSON (CORS-guarded)
                   v
[ Spring Boot 3.3 REST API (Java 21) ]
  ├── RateLimitFilter (Per-IP Fixed-Window Quota)
  ├── Jakarta Bean Validation (@Valid DTOs)
  └── GlobalExceptionHandler (Structured JSON Errors)
                   |
                   v
[ JobService (Transactional State Guard) ]
                   |
                   v
[ JobExecutionEngine (Single-Instance Concurrent Core) ]
  ├── PriorityBlockingQueue<PrioritizedJobTask>  (Priority + FIFO tie-breaking)
  ├── ScheduledExecutorService                   (Future SCHEDULED & Backoff RETRYING)
  ├── Bounded ExecutorService + Semaphore        (Configurable Worker Pool Cap)
  ├── ConcurrentHashMap<String>                  (Single-JVM Duplicate Prevention)
  └── JobHandlerRegistry                         (5 Safe Allowlisted Handlers Only)
                   |
                   v
[ Spring Data JPA Repositories ]
  ├── MySQL 8 (Production Profile)
  └── H2 In-Memory (Automated Tests & Local Demo Profile)
```

## 2. Job State Machine

```text
SCHEDULED ──(scheduledAt reached)──> QUEUED ──(worker pickup)──> RUNNING
    │                                   │                          ├──(success)──> COMPLETED
    │                                   │                          ├──(transient fail & retries < max)──> RETRYING ──(backoff elapsed)──> QUEUED
    │                                   │                          └──(retries exhausted or timeout)────> FAILED ──(manual retry)──> QUEUED
    └──(operator cancel)────────────────┴──(operator cancel)──> CANCELLED
```

## 3. Fault Tolerance & Documented Limitations

- **Automatic Retry & Exponential Backoff**: Computed deterministically via `BackoffCalculator`: `min(baseDelayMs * multiplier^(attempt - 1), maxDelayMs)`.
- **Commit-Before-Dispatch**: Newly created, retried, and manually promoted jobs enter the in-memory queue only after the database transaction commits, preventing workers from consuming uncommitted rows.
- **Execution Timeout**: Each handler runs inside a monitored `Future<String>` with `future.get(timeoutMs, MILLISECONDS)`. Exceeding the timeout cancels and interrupts the worker task (`future.cancel(true)`).
- **Restart Recovery**: On `ApplicationReadyEvent`, `JobExecutionEngine.recoverInterruptedJobsOnStartup()` resets any jobs left in `RUNNING` state back to `QUEUED` and re-enqueues all pending `QUEUED` jobs.
- **Single-Instance Scope**: Duplicate prevention (`inFlightJobIds`) and the in-memory `PriorityBlockingQueue` operate within a single JVM instance. Running multiple horizontal backend replicas without adding a distributed lock or queue (e.g., PostgreSQL `FOR UPDATE SKIP LOCKED`, Redis, or Kafka) would allow duplicate execution across nodes.
- **At-Least-Once Semantics**: If a JVM crashes immediately after a handler produces side effects but before the JPA commit finishes, startup recovery will re-execute the job. Handlers must therefore remain idempotent.
