package com.taskflow.engine;

import com.taskflow.config.TaskFlowProperties;
import com.taskflow.dto.WorkerStatusResponse;
import com.taskflow.handler.JobExecutionHandler;
import com.taskflow.handler.JobHandlerRegistry;
import com.taskflow.model.*;
import com.taskflow.repository.JobExecutionRepository;
import com.taskflow.repository.JobRepository;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Core single-instance Java concurrent execution engine.
 *
 * Architectural guarantees and documented limitations:
 * - Thread-safe priority queue (PriorityBlockingQueue) with FIFO ordering for equal priorities.
 * - Bounded worker thread pool (ExecutorService) enforcing configurable concurrency limits.
 * - Duplicate concurrent execution prevention within a single JVM via ConcurrentHashMap.
 * - Timeout enforcement via dedicated Future.get(timeoutMs, MILLISECONDS) cancellation.
 * - Automatic retry with capped exponential backoff via ScheduledExecutorService.
 * - Startup recovery of interrupted RUNNING/QUEUED jobs on ApplicationReadyEvent.
 * - Semantics: Single-instance, at-least-once execution (handlers must be idempotent).
 */
@Component
public class JobExecutionEngine {

    private static final Logger log = LoggerFactory.getLogger(JobExecutionEngine.class);

    private final JobRepository jobRepository;
    private final JobExecutionRepository executionRepository;
    private final JobHandlerRegistry handlerRegistry;
    private final BackoffCalculator backoffCalculator;
    private final TaskFlowProperties properties;

    private final PriorityBlockingQueue<PrioritizedJobTask> priorityQueue = new PriorityBlockingQueue<>();
    private final Set<String> inFlightJobIds = ConcurrentHashMap.newKeySet();
    private final Set<String> queuedJobIds = ConcurrentHashMap.newKeySet();
    private final Map<String, WorkerTracker> workerTrackers = new ConcurrentHashMap<>();
    private final AtomicBoolean running = new AtomicBoolean(true);
    private final Instant engineStartedAt = Instant.now();

    private final ExecutorService workerPool;
    private final ExecutorService timeoutRunnerPool;
    private final ScheduledExecutorService schedulerPool;
    private final Thread dispatcherThread;
    private final Semaphore concurrencyPermits;

    public JobExecutionEngine(
        JobRepository jobRepository,
        JobExecutionRepository executionRepository,
        JobHandlerRegistry handlerRegistry,
        BackoffCalculator backoffCalculator,
        TaskFlowProperties properties
    ) {
        this.jobRepository = jobRepository;
        this.executionRepository = executionRepository;
        this.handlerRegistry = handlerRegistry;
        this.backoffCalculator = backoffCalculator;
        this.properties = properties;

        int poolSize = Math.max(1, properties.getWorkerPoolSize());
        this.concurrencyPermits = new Semaphore(poolSize, true);

        for (int i = 1; i <= poolSize; i++) {
            String workerId = "worker-" + i;
            String threadName = "taskflow-worker-" + i;
            workerTrackers.put(workerId, new WorkerTracker(workerId, threadName));
        }

        AtomicInteger threadIndex = new AtomicInteger(1);
        this.workerPool = Executors.newFixedThreadPool(poolSize, r -> {
            int idx = ((threadIndex.getAndIncrement() - 1) % poolSize) + 1;
            Thread t = new Thread(r, "taskflow-worker-" + idx);
            t.setDaemon(false);
            return t;
        });

        this.timeoutRunnerPool = Executors.newCachedThreadPool(r -> {
            Thread t = new Thread(r, "taskflow-handler-exec");
            t.setDaemon(true);
            return t;
        });

        this.schedulerPool = Executors.newScheduledThreadPool(2, r -> {
            Thread t = new Thread(r, "taskflow-scheduler");
            t.setDaemon(true);
            return t;
        });

        this.dispatcherThread = new Thread(this::dispatchLoop, "taskflow-dispatcher");
        this.dispatcherThread.setDaemon(true);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void startAndRecover() {
        int recovered = recoverInterruptedJobsOnStartup();
        log.info("TaskFlow engine started with {} workers; recovered {} pending/interrupted job(s).",
            properties.getWorkerPoolSize(), recovered);

        dispatcherThread.start();
        schedulerPool.scheduleWithFixedDelay(
            this::pollScheduledAndRetryingJobs,
            250L,
            Math.max(100L, properties.getSchedulerPollIntervalMs()),
            TimeUnit.MILLISECONDS
        );
    }

    /**
     * Recovers jobs left in RUNNING or QUEUED state after an unexpected instance restart.
     * Interrupted RUNNING jobs are reset to QUEUED and re-enqueued (at-least-once semantics).
     */
    public int recoverInterruptedJobsOnStartup() {
        List<Job> recoverable = jobRepository.findByStatusInOrderByCreatedAtAsc(
            List.of(JobStatus.RUNNING, JobStatus.QUEUED)
        );
        int count = 0;
        for (Job job : recoverable) {
            if (job.getStatus() == JobStatus.RUNNING) {
                executionRepository.findFirstByJob_IdAndStatusOrderByAttemptNumberDesc(
                    job.getId(), ExecutionStatus.RUNNING
                ).ifPresent(execution -> {
                    Instant interruptedAt = Instant.now();
                    execution.setStatus(ExecutionStatus.INTERRUPTED);
                    execution.setCompletedAt(interruptedAt);
                    execution.setErrorMessage("Execution interrupted by application restart.");
                    execution.setDurationMs(Math.max(1L,
                        Duration.between(execution.getStartedAt(), interruptedAt).toMillis()));
                    executionRepository.save(execution);
                });
                job.setStatus(JobStatus.QUEUED);
                job.setAssignedWorker(null);
                job.setLastError("Recovered from interrupted RUNNING state on instance restart (at-least-once).");
                jobRepository.save(job);
            }
            enqueue(job);
            count++;
        }
        return count;
    }

    public boolean enqueue(Job job) {
        if (job == null || job.getStatus() != JobStatus.QUEUED) {
            return false;
        }
        if (inFlightJobIds.contains(job.getId())) {
            return false;
        }
        if (!queuedJobIds.add(job.getId())) {
            return false;
        }
        priorityQueue.offer(new PrioritizedJobTask(job.getId(), job.getPriority(), job.getSequenceNumber()));
        return true;
    }

    public void pollScheduledAndRetryingJobs() {
        if (!running.get()) return;
        try {
            Instant now = Instant.now();

            List<Job> dueScheduled = jobRepository.findByStatusAndScheduledAtLessThanEqual(JobStatus.SCHEDULED, now);
            for (Job job : dueScheduled) {
                job.setStatus(JobStatus.QUEUED);
                Job saved = jobRepository.save(job);
                enqueue(saved);
            }

            List<Job> dueRetries = jobRepository.findByStatusAndNextRetryAtLessThanEqual(JobStatus.RETRYING, now);
            for (Job job : dueRetries) {
                job.setStatus(JobStatus.QUEUED);
                job.setNextRetryAt(null);
                Job saved = jobRepository.save(job);
                enqueue(saved);
            }
        } catch (Exception ex) {
            log.error("Failed to poll scheduled and retrying TaskFlow jobs; the next poll will retry.", ex);
        }
    }

    private void dispatchLoop() {
        while (running.get() && !Thread.currentThread().isInterrupted()) {
            boolean permitAcquired = false;
            try {
                concurrencyPermits.acquire();
                permitAcquired = true;
                if (!running.get()) {
                    concurrencyPermits.release();
                    break;
                }

                PrioritizedJobTask task = priorityQueue.take();
                queuedJobIds.remove(task.getJobId());
                workerPool.submit(() -> {
                    try {
                        executeJobTask(task.getJobId());
                    } finally {
                        concurrencyPermits.release();
                    }
                });
                permitAcquired = false;
            } catch (InterruptedException e) {
                if (permitAcquired) {
                    concurrencyPermits.release();
                }
                Thread.currentThread().interrupt();
                break;
            } catch (Exception ex) {
                if (permitAcquired) {
                    concurrencyPermits.release();
                }
                log.error("Unexpected error in TaskFlow dispatcher loop", ex);
            }
        }
    }

    /**
     * Executes a single job attempt with duplicate concurrent execution prevention,
     * persistent JobExecution tracking, timeout enforcement, and capped exponential backoff.
     */
    public void executeJobTask(String jobId) {
        if (!inFlightJobIds.add(jobId)) {
            log.debug("Prevented duplicate concurrent execution for job {}", jobId);
            return;
        }

        String threadName = Thread.currentThread().getName();
        String workerKey = threadName.replace("taskflow-", "");
        WorkerTracker tracker = workerTrackers.computeIfAbsent(
            workerKey,
            k -> new WorkerTracker(k, threadName)
        );

        JobExecution execution = null;
        long startNanos = System.nanoTime();

        try {
            Job job = jobRepository.findById(jobId).orElse(null);
            if (job == null || job.getStatus() != JobStatus.QUEUED) {
                return;
            }

            int attemptNumber = job.getRetryCount() + 1;
            Instant attemptStart = Instant.now();

            job.setStatus(JobStatus.RUNNING);
            if (job.getStartedAt() == null) {
                job.setStartedAt(attemptStart);
            }
            job.setAssignedWorker(threadName);
            job = jobRepository.save(job);

            tracker.markBusy(job);

            execution = new JobExecution();
            execution.setJob(job);
            execution.setAttemptNumber(attemptNumber);
            execution.setWorkerThread(threadName);
            execution.setStatus(ExecutionStatus.RUNNING);
            execution.setStartedAt(attemptStart);
            execution = executionRepository.save(execution);

            JobExecutionHandler handler = handlerRegistry.getHandler(job.getJobType());
            final Job jobRef = job;
            Future<String> future = timeoutRunnerPool.submit(() -> handler.execute(jobRef, attemptNumber));

            String outputSummary;
            try {
                outputSummary = future.get(job.getTimeoutMs(), TimeUnit.MILLISECONDS);
            } catch (TimeoutException te) {
                future.cancel(true);
                handleFailure(job, execution, tracker, startNanos, ExecutionStatus.TIMED_OUT,
                    "ExecutionTimeoutException: Exceeded configured timeout of " + job.getTimeoutMs() + "ms");
                return;
            } catch (ExecutionException ee) {
                Throwable cause = ee.getCause() != null ? ee.getCause() : ee;
                handleFailure(job, execution, tracker, startNanos, ExecutionStatus.FAILED,
                    cause.getClass().getSimpleName() + ": " + cause.getMessage());
                return;
            } catch (InterruptedException ie) {
                future.cancel(true);
                Thread.currentThread().interrupt();
                handleFailure(job, execution, tracker, startNanos, ExecutionStatus.INTERRUPTED,
                    "Worker thread interrupted during graceful shutdown.");
                return;
            }

            long durationMs = Math.max(1L, TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startNanos));
            Instant completedAt = Instant.now();

            execution.setStatus(ExecutionStatus.SUCCESS);
            execution.setCompletedAt(completedAt);
            execution.setDurationMs(durationMs);
            execution.setOutputSummary(outputSummary);
            executionRepository.save(execution);

            job.setStatus(JobStatus.COMPLETED);
            job.setCompletedAt(completedAt);
            job.setExecutionDurationMs(durationMs);
            job.setAssignedWorker(null);
            job.setLastError(null);
            jobRepository.save(job);

            tracker.recordSuccess(durationMs);
        } finally {
            tracker.markIdle();
            inFlightJobIds.remove(jobId);
        }
    }

    private void handleFailure(
        Job job,
        JobExecution execution,
        WorkerTracker tracker,
        long startNanos,
        ExecutionStatus execStatus,
        String errorMessage
    ) {
        long durationMs = Math.max(1L, TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startNanos));
        Instant failedAt = Instant.now();

        execution.setStatus(execStatus);
        execution.setCompletedAt(failedAt);
        execution.setDurationMs(durationMs);
        execution.setErrorMessage(truncate(errorMessage, 950));
        executionRepository.save(execution);

        job.setAssignedWorker(null);
        job.setExecutionDurationMs(durationMs);
        job.setLastError(truncate(errorMessage, 950));

        if (job.getRetryCount() < job.getMaxRetries()) {
            int nextRetryAttempt = job.getRetryCount() + 1;
            long delayMs = backoffCalculator.calculateDelayMs(
                nextRetryAttempt,
                job.getRetryDelayMs(),
                job.getBackoffMultiplier(),
                job.getMaxRetryDelayMs()
            );
            job.setRetryCount(nextRetryAttempt);
            job.setStatus(JobStatus.RETRYING);
            job.setNextRetryAt(failedAt.plusMillis(delayMs));
            jobRepository.save(job);

            schedulerPool.schedule(() -> {
                if (running.get()) {
                    pollScheduledAndRetryingJobs();
                }
            }, delayMs, TimeUnit.MILLISECONDS);
        } else {
            job.setStatus(JobStatus.FAILED);
            job.setCompletedAt(failedAt);
            jobRepository.save(job);
        }

        tracker.recordFailure(durationMs);
    }

    public List<WorkerStatusResponse> getWorkerSnapshots() {
        long elapsedMs = Math.max(1000L, Duration.between(engineStartedAt, Instant.now()).toMillis());
        List<WorkerStatusResponse> result = new ArrayList<>();
        workerTrackers.values().stream()
            .sorted((a, b) -> a.workerId.compareTo(b.workerId))
            .forEach(t -> result.add(t.toResponse(elapsedMs)));
        return result;
    }

    public int getActiveWorkerCount() {
        return (int) workerTrackers.values().stream().filter(t -> t.busy.get()).count();
    }

    public int getMaxWorkerCount() {
        return Math.max(1, properties.getWorkerPoolSize());
    }

    public int getInMemoryQueueSize() {
        return priorityQueue.size();
    }

    @PreDestroy
    public void shutdownGracefully() {
        log.info("Initiating graceful shutdown of TaskFlow execution engine...");
        running.set(false);
        dispatcherThread.interrupt();
        schedulerPool.shutdownNow();
        workerPool.shutdown();
        timeoutRunnerPool.shutdown();

        try {
            if (!workerPool.awaitTermination(properties.getShutdownAwaitSeconds(), TimeUnit.SECONDS)) {
                workerPool.shutdownNow();
            }
            if (!timeoutRunnerPool.awaitTermination(5, TimeUnit.SECONDS)) {
                timeoutRunnerPool.shutdownNow();
            }
        } catch (InterruptedException e) {
            workerPool.shutdownNow();
            timeoutRunnerPool.shutdownNow();
            Thread.currentThread().interrupt();
        }
    }

    private String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() <= max ? s : s.substring(0, max);
    }

    private static final class WorkerTracker {
        final String workerId;
        final String threadName;
        final AtomicBoolean busy = new AtomicBoolean(false);
        final AtomicLong jobsCompleted = new AtomicLong(0);
        final AtomicLong jobsFailed = new AtomicLong(0);
        final AtomicLong totalBusyTimeMs = new AtomicLong(0);
        volatile String currentJobId;
        volatile String currentJobName;
        volatile JobPriority currentJobPriority;
        volatile Instant currentJobStartedAt;

        WorkerTracker(String workerId, String threadName) {
            this.workerId = workerId;
            this.threadName = threadName;
        }

        void markBusy(Job job) {
            this.currentJobId = job.getId();
            this.currentJobName = job.getName();
            this.currentJobPriority = job.getPriority();
            this.currentJobStartedAt = Instant.now();
            this.busy.set(true);
        }

        void markIdle() {
            this.busy.set(false);
            this.currentJobId = null;
            this.currentJobName = null;
            this.currentJobPriority = null;
            this.currentJobStartedAt = null;
        }

        void recordSuccess(long durationMs) {
            jobsCompleted.incrementAndGet();
            totalBusyTimeMs.addAndGet(durationMs);
        }

        void recordFailure(long durationMs) {
            jobsFailed.incrementAndGet();
            totalBusyTimeMs.addAndGet(durationMs);
        }

        WorkerStatusResponse toResponse(long elapsedWindowMs) {
            long busyMs = totalBusyTimeMs.get();
            if (busy.get() && currentJobStartedAt != null) {
                busyMs += Math.max(0L, Duration.between(currentJobStartedAt, Instant.now()).toMillis());
            }
            int util = (int) Math.min(100L, Math.round((busyMs * 100.0) / elapsedWindowMs));
            return new WorkerStatusResponse(
                workerId,
                threadName,
                busy.get() ? "BUSY" : "IDLE",
                currentJobId,
                currentJobName,
                currentJobPriority,
                currentJobStartedAt,
                jobsCompleted.get(),
                jobsFailed.get(),
                totalBusyTimeMs.get(),
                util
            );
        }
    }
}
