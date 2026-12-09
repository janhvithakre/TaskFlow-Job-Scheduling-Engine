# TaskFlow REST API & Deployment Guide

## REST API Reference

Base URL: `http://localhost:8080` (or your hosted backend URL via `VITE_API_BASE_URL`).

| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Service readiness, active/max workers, in-memory queue depth | `200` |
| `GET` | `/api/jobs` | Paginated, filterable job list (`status`, `priority`, `search`, `page`, `size`) | `200` |
| `POST` | `/api/jobs` | Validate and enqueue/schedule a job using an allowlisted `jobType` | `201`, `400`, `401`, `409`, `429` |
| `GET` | `/api/jobs/{id}` | Fetch single job metadata, retry counters, and last error | `200`, `404` |
| `POST` | `/api/jobs/{id}/cancel` | Cancel a `SCHEDULED`, `QUEUED`, or `RETRYING` job | `200`, `401`, `404`, `409` |
| `POST` | `/api/jobs/{id}/retry` | Manually re-queue a `FAILED` or `CANCELLED` job | `200`, `401`, `404`, `409` |
| `POST` | `/api/jobs/{id}/run-now` | Immediately enqueue a `SCHEDULED` job | `200`, `401`, `404`, `409` |
| `GET` | `/api/jobs/{id}/executions` | List ordered persistent `JobExecution` attempt records | `200`, `404` |
| `GET` | `/api/executions` | Paginated recent execution history (`page`, `size`) | `200` |
| `GET` | `/api/metrics` | Dynamically computed counts, success rate, average duration, worker load | `200` |
| `GET` | `/api/workers` | Live bounded worker pool thread snapshots and utilisation | `200` |
| `POST` | `/api/demo/seed` | Trigger deterministic synthetic scenario (`ecommerce-orders`, `payment-recovery`, `batch-processing`) | `201`, `400`, `401` |
| `GET` | `/api/retry-policies` | List persisted `RetryPolicy` configurations | `200` |
| `PUT` | `/api/retry-policies/{id}` | Update retry policy parameters | `200`, `401`, `404` |

## Authentication

TaskFlow uses Spring Security HTTP Basic authentication for mutating REST operations (`POST`, `PUT`, `PATCH`, and `DELETE`). GET requests, health checks, and the credential-free frontend demonstration mode remain public. Configure `TASKFLOW_ADMIN_USERNAME` and `TASKFLOW_ADMIN_PASSWORD` through the backend environment. The H2 profile generates a runtime-only development password if none is configured; the MySQL profile requires an explicit administrator password.

## Deployment Guide

### 1. Frontend on Vercel
1. Connect the repository to Vercel (root directory contains Vite config and `vercel.json`).
2. Set `VITE_API_BASE_URL` to your deployed Java backend URL (leave unset to run in labeled Frontend Demonstration Mode).
3. Build command: `npm run build` · Output directory: `dist`.

### 2. Java Backend via Docker (Render / Railway / Cloud Run / Fly.io)
1. Point the Docker service to `backend/Dockerfile`.
2. Configure environment variables (never commit real secrets):
   - `PORT=8080` (automatically supplied by most PaaS providers)
   - `SPRING_PROFILES_ACTIVE=mysql` (or `h2` for ephemeral demo hosting)
   - `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` (required when `SPRING_PROFILES_ACTIVE=mysql`)
   - `TASKFLOW_CORS_ALLOWED_ORIGINS=https://your-vercel-domain.vercel.app`
   - `TASKFLOW_ADMIN_USERNAME` and `TASKFLOW_ADMIN_PASSWORD` (required for protected mutating operations)
   - `TASKFLOW_WORKER_POOL_SIZE=4`
   - `TASKFLOW_MAX_ACTIVE_JOBS=250`
   - `TASKFLOW_RATE_LIMIT_PER_MINUTE=120`
3. Database credentials and administrator secrets must only be supplied through the hosting provider's environment or secret manager. Do not place secrets in `VITE_*` variables or commit `.env` files.

### 3. Local Full-Stack with Docker Compose
```bash
cp .env.example .env
# Replace DB_PASSWORD and MYSQL_ROOT_PASSWORD in .env with unique local secrets.
docker compose up --build
```
