# TaskFlow — Fault-Tolerant Job Scheduling & Execution Engine

**Schedule intelligently. Execute reliably. Recover automatically.**

![TaskFlow project showcase banner](assets/taskflow-project-showcase-banner.png)

![TaskFlow dashboard showcase banner](assets/taskflow-dashboard-showcase-banner.png)

TaskFlow is a full-stack software engineering portfolio project consisting of a **Java 21 / Spring Boot 3.3 concurrent job execution backend** and an **enterprise-grade React + TypeScript observability console**.

> **Preview / Demonstration Mode Note:** When `VITE_API_BASE_URL` is unset (such as in browser-only preview sandboxes that cannot execute a JVM), the frontend transparently runs in **Frontend Demonstration Mode** using a deterministic TypeScript simulation of the priority queue, bounded worker pool, and exponential backoff engine. Connecting a running Java Spring Boot backend via `VITE_API_BASE_URL` switches the dashboard seamlessly to live REST API mode.

---

## Problem Statement

Modern backend systems routinely process asynchronous work—invoice generation, batch ETL partitions, file schema validation, and outbound webhooks. Naively spawning unbounded threads or running blocking loops inside HTTP request handlers causes thread exhaustion, silent data loss on transient failures, and zero operational visibility. TaskFlow solves this within a single-instance Java architecture using priority scheduling, bounded concurrency, persistent state tracking, capped exponential backoff, timeout enforcement, and startup recovery.

---

## Key Features

- **Priority & FIFO Scheduling**: `PriorityBlockingQueue<PrioritizedJobTask>` executes `CRITICAL > HIGH > MEDIUM > LOW` and preserves strict FIFO sequence ordering for equal priorities.
- **Bounded Concurrent Worker Pool**: Configurable `ExecutorService` + `Semaphore` cap prevents thread saturation and protects system resources.
- **Fault Tolerance & Recovery**: Automatic retry with capped exponential backoff (`min(base * mult^(attempt-1), maxDelay)`), per-attempt timeout cancellation (`Future.get(timeout)`), duplicate concurrent execution prevention, manual retry triage, and automatic recovery of interrupted `RUNNING` jobs on startup.
- **Persistent Relational Storage**: Spring Data JPA entities (`Job`, `JobExecution`, `RetryPolicy`) with indexes, optimistic locking, MySQL 8 production profile, and H2 test/demo profile.
- **Safe Predefined Handlers**: Only five statically compiled allowlisted job types (`REPORT_GENERATION`, `DATA_PROCESSING`, `FILE_VALIDATION`, `NOTIFICATION_SIMULATION`, `SYSTEM_HEALTH_CHECK`)—never arbitrary user code.
- **11-Page Enterprise Observability UI**: Overview, Create Job, Job Queue, Scheduled Jobs, Execution History, Failed Jobs, Worker Monitoring, Retry Policies, Performance Analytics (with live reproducible benchmark), API Documentation (interactive endpoint explorer), and About Project.
- **3 Interactive Demo Scenarios**: E-Commerce Order Processing (priority & FIFO), Payment Service Failure (transient 503 backoff recovery & triage), and Batch Data Processing (bounded worker pool saturation).

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot 3.3, Spring Data JPA, Jakarta Bean Validation, Maven, `PriorityBlockingQueue`, `ExecutorService`, `ScheduledExecutorService` |
| **Database** | MySQL 8 (production), H2 in-memory (automated testing & local demo) |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Recharts |
| **Testing** | JUnit 5, Mockito, Spring Boot `MockMvc` Integration Tests |
| **DevOps** | Docker (multi-stage Temurin 21 JRE), Docker Compose, GitHub Actions CI, Vercel |

---

## Architecture Diagram

![TaskFlow system architecture banner](assets/taskflow-system-architecture-banner.png)

```text
┌───────────────────────────┐      REST / JSON      ┌─────────────────────────────────────┐
│   React + TS Dashboard    │ ────────────────────> │      Spring Boot 3.3 REST API       │
│  (11 Views · Recharts)    │                       │  RateLimitFilter · @Valid · CORS    │
└───────────────────────────┘                       └──────────────────┬──────────────────┘
                                                                       │
                                                                       v
                                                    ┌─────────────────────────────────────┐
                                                    │     Java JobExecutionEngine         │
                                                    │  • PriorityBlockingQueue (FIFO)     │
                                                    │  • ScheduledExecutorService         │
                                                    │  • Bounded ExecutorService Pool     │
                                                    │  • ConcurrentHashMap Deduplication  │
                                                    │  • Safe Allowlisted Job Handlers    │
                                                    └──────────────────┬──────────────────┘
                                                                       │ Spring Data JPA
                                                                       v
                                                    ┌─────────────────────────────────────┐
                                                    │      MySQL 8 / H2 Persistence       │
                                                    │   Job · JobExecution · RetryPolicy  │
                                                    └─────────────────────────────────────┘
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for deep architectural notes.

---

## Job Lifecycle

```text
SCHEDULED ──(scheduledAt reached)──> QUEUED ──(worker pickup)──> RUNNING
                                       │                           ├──> COMPLETED
                                       │                           ├──> RETRYING ──(backoff)──> QUEUED
                                       │                           └──> FAILED ────(manual retry)──> QUEUED
                                       └──(operator cancel)──> CANCELLED
```

---

## REST API Summary

Full reference and cURL examples are documented in [`docs/API_AND_DEPLOYMENT.md`](docs/API_AND_DEPLOYMENT.md) and interactively testable on the **API Documentation** page inside the app.

- `GET /api/health` — Engine readiness, active workers, and queue depth
- `GET /api/jobs` — Paginated, filterable job queue (`status`, `priority`, `search`, `page`, `size`)
- `POST /api/jobs` — Create and validate a new job
- `GET /api/jobs/{id}` — Inspect job metadata and error traces
- `POST /api/jobs/{id}/cancel` — Cancel a `SCHEDULED`, `QUEUED`, or `RETRYING` job
- `POST /api/jobs/{id}/retry` — Manually re-enqueue a `FAILED` or `CANCELLED` job
- `POST /api/jobs/{id}/run-now` — Immediately enqueue a `SCHEDULED` job
- `GET /api/jobs/{id}/executions` — Retrieve persistent attempt history
- `GET /api/executions` — Paginated recent execution history
- `GET /api/metrics` — Dynamically computed system KPIs
- `GET /api/workers` — Live bounded thread-pool snapshots
- `POST /api/demo/seed` — Trigger Scenarios 1, 2, or 3

---

## Project Banners

The three supplied portfolio banners are embedded above: the project showcase, dashboard showcase, and system architecture diagram.

---

## Automated Testing

Run the JUnit 5, Mockito, and Spring Boot integration test suite locally (requires JDK 21 and Maven 3.9+):

```bash
cd backend
mvn test
```

Test coverage in `backend/src/test/java/com/taskflow/`:
- `engine/PrioritizedJobTaskTest.java` — Priority ordering and FIFO tie-breaking
- `engine/BackoffCalculatorTest.java` — Exponential backoff progression and max delay cap
- `engine/JobExecutionEngineTest.java` — Bounded concurrency limit, timeout enforcement, retry exhaustion, and restart recovery
- `service/JobServiceTest.java` — Mockito unit tests for creation, scheduling, active job cap, cancellation, and manual retry
- `controller/JobControllerIntegrationTest.java` — Full `MockMvc` + H2 REST integration tests

**Verified local result:** `mvn test` completed with **23 tests passed, 0 failures, 0 errors, and 0 skipped** using OpenJDK 21.0.13.1 and Maven 3.10.2. The H2 integration tests use the dedicated test profile and do not require external database credentials. The suite also verifies that anonymous mutating API requests receive HTTP 401 while public health reads remain accessible.

---

## Reproducible Performance Benchmark Methodology

TaskFlow includes two transparent, reproducible benchmarks comparing **Sequential (1 worker)** vs. **Concurrent (4 workers)** execution over identical deterministic synthetic workloads (SHA-256 hashing + bounded wait):

1. **JVM Benchmark Harness** (`backend/src/main/java/com/taskflow/benchmark/ConcurrencyBenchmarkRunner.java`):
   ```bash
   cd backend
   mvn test-compile exec:java -Dexec.mainClass="com.taskflow.benchmark.ConcurrencyBenchmarkRunner"
   ```
   Measures and prints wall-clock total time, throughput (jobs/sec), average task duration, worker utilisation, JVM version, OS, and available CPU cores.
2. **In-Browser Interactive Benchmark**: Available on the **Performance Analytics** page using `performance.now()` so visitors can observe live measured wall-clock differences directly.

**Measured local JVM run:** On Windows 11 with OpenJDK 21.0.13.1 and 12 reported processors, the harness ran 24 tasks (100 ms base wait plus deterministic 0–30 ms variation and SHA-256 hashing). One measured run produced:

| Mode | Workers | Total time | Throughput | Average task duration | Worker utilisation |
|---|---:|---:|---:|---:|---:|
| Sequential | 1 | 3,002 ms | 7.99 jobs/s | 124 ms | 98.8% |
| Concurrent | 4 | 809 ms | 29.67 jobs/s | 123 ms | 91.3% |

The measured wall-clock speedup was **3.71x** for this run. This is a small synthetic workload with one reported run, not a statistically controlled benchmark or a prediction of production throughput; timings vary by machine and load.

**Verified frontend bundle:** After route-based lazy loading, `npm run build` produced an entry chunk of 288.29 kB minified (88.05 kB gzip) and a separate chart chunk of 420.56 kB minified (119.46 kB gzip). The route chunks are loaded lazily and Vite emitted no chunk-size warning in the final build.

---

## Local Development & Deployment

### Run Frontend Locally
```bash
npm ci
npm run dev
```

### Run Java Backend Locally (H2 Demo Profile)
```bash
cd backend
mvn spring-boot:run
```

### Run Full Stack with MySQL via Docker Compose
```bash
cp .env.example .env
# Replace DB_PASSWORD and MYSQL_ROOT_PASSWORD in .env with unique local secrets.
docker compose up --build
```

For Vercel frontend deployment and Docker cloud hosting (`PORT`, `DB_URL`, `VITE_API_BASE_URL`, `TASKFLOW_CORS_ALLOWED_ORIGINS`), see [`docs/API_AND_DEPLOYMENT.md`](docs/API_AND_DEPLOYMENT.md).

---

## Known Limitations

- **Single-Instance Architecture**: The priority queue and duplicate-execution lock live in JVM memory (`PriorityBlockingQueue` and `ConcurrentHashMap`). TaskFlow does not claim distributed multi-node fault tolerance.
- **At-Least-Once Execution**: Startup recovery re-queues jobs interrupted mid-execution during an ungraceful crash. TaskFlow does not claim exactly-once execution; handlers must be idempotent.
- **No External Service Integrations**: All predefined job handlers execute deterministic synthetic workloads safely inside the JVM.
- **Authentication Scope**: Spring Security HTTP Basic authentication protects mutating `/api/**` operations with the `ADMIN` role. `TASKFLOW_ADMIN_PASSWORD` must be configured for the MySQL profile. This implementation is appropriate for a small single-service deployment, but does not provide user sessions, JWT/OAuth2 identity federation, or multi-user RBAC.
- **Live Frontend Credentials**: The public Vercel frontend remains credential-free and never receives database or administrator secrets. Live mutating controls require the browser/API client to authenticate separately; configure a secure gateway or add a dedicated login flow before exposing live write operations.
- **Cooperative Timeout Cancellation**: The engine interrupts timed-out handler threads. Java cannot forcibly stop a handler that ignores interrupts; all currently registered handlers use bounded, interruptible work.

## Future Improvements

- Multi-node coordination using PostgreSQL/MySQL `FOR UPDATE SKIP LOCKED` or Redis Streams with lease heartbeats
- Cron expression scheduling and DAG workflow dependencies between parent/child jobs
- Dead-letter queue (DLQ) archival and Prometheus/OpenTelemetry metrics export
- JWT/OAuth2 identity federation and fine-grained multi-tenant role controls
