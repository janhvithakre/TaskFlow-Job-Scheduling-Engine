package com.taskflow.engine;

import com.taskflow.config.TaskFlowProperties;
import com.taskflow.handler.JobExecutionHandler;
import com.taskflow.handler.JobHandlerRegistry;
import com.taskflow.model.*;
import com.taskflow.repository.JobExecutionRepository;
import com.taskflow.repository.JobRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Map;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JobExecutionEngineTest {

    @Mock private JobRepository jobRepository;
    @Mock private JobExecutionRepository executionRepository;

    private JobExecutionEngine engine;

    @AfterEach
    void tearDown() {
        if (engine != null) {
            engine.shutdownGracefully();
        }
    }

    @Test
    void transitionsToRetryingOnTransientFailureAndFailsWhenRetryLimitExhausted() {
        JobExecutionHandler failingHandler = new JobExecutionHandler() {
            @Override public JobType supportedType() { return JobType.NOTIFICATION_SIMULATION; }
            @Override public String execute(Job job, int attempt) {
                throw new IllegalStateException("Simulated 503 Gateway Timeout");
            }
        };

        TaskFlowProperties props = new TaskFlowProperties();
        props.setWorkerPoolSize(2);
        engine = new JobExecutionEngine(
            jobRepository, executionRepository, new JobHandlerRegistry(List.of(failingHandler)),
            new BackoffCalculator(), props
        );

        Job job = new Job();
        job.setId("job-retry-1");
        job.setName("Payment Webhook");
        job.setJobType(JobType.NOTIFICATION_SIMULATION);
        job.setPriority(JobPriority.CRITICAL);
        job.setStatus(JobStatus.QUEUED);
        job.setMaxRetries(1);
        job.setRetryDelayMs(500L);
        job.setBackoffMultiplier(2.0);
        job.setMaxRetryDelayMs(5000L);
        job.setTimeoutMs(5000L);

        when(jobRepository.findById("job-retry-1")).thenReturn(Optional.of(job));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(executionRepository.save(any(JobExecution.class))).thenAnswer(inv -> inv.getArgument(0));

        // Attempt 1 fails -> RETRYING with retryCount = 1
        engine.executeJobTask("job-retry-1");
        assertThat(job.getStatus()).isEqualTo(JobStatus.RETRYING);
        assertThat(job.getRetryCount()).isEqualTo(1);
        assertThat(job.getNextRetryAt()).isNotNull();

        // Attempt 2 fails -> retries exhausted -> FAILED
        job.setStatus(JobStatus.QUEUED);
        engine.executeJobTask("job-retry-1");
        assertThat(job.getStatus()).isEqualTo(JobStatus.FAILED);
        assertThat(job.getLastError()).contains("Simulated 503 Gateway Timeout");
    }

    @Test
    void succeedsAfterOneTransientFailureAndRetry() {
        JobExecutionHandler recoveringHandler = new JobExecutionHandler() {
            @Override public JobType supportedType() { return JobType.NOTIFICATION_SIMULATION; }
            @Override public String execute(Job job, int attempt) {
                if (attempt == 1) {
                    throw new IllegalStateException("Temporary failure");
                }
                return "Recovered";
            }
        };

        TaskFlowProperties props = new TaskFlowProperties();
        engine = new JobExecutionEngine(
            jobRepository, executionRepository, new JobHandlerRegistry(List.of(recoveringHandler)),
            new BackoffCalculator(), props
        );

        Job job = new Job();
        job.setId("job-recovery-1");
        job.setName("Recover after retry");
        job.setJobType(JobType.NOTIFICATION_SIMULATION);
        job.setPriority(JobPriority.HIGH);
        job.setStatus(JobStatus.QUEUED);
        job.setMaxRetries(1);
        job.setRetryDelayMs(500L);
        job.setBackoffMultiplier(2.0);
        job.setMaxRetryDelayMs(5000L);
        job.setTimeoutMs(5000L);

        when(jobRepository.findById("job-recovery-1")).thenReturn(Optional.of(job));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(executionRepository.save(any(JobExecution.class))).thenAnswer(inv -> inv.getArgument(0));

        engine.executeJobTask("job-recovery-1");
        assertThat(job.getStatus()).isEqualTo(JobStatus.RETRYING);

        job.setStatus(JobStatus.QUEUED);
        engine.executeJobTask("job-recovery-1");

        assertThat(job.getStatus()).isEqualTo(JobStatus.COMPLETED);
        assertThat(job.getLastError()).isNull();
    }

    @Test
    void enforcesExecutionTimeoutAndMarksJobRetryingOrFailed() {
        JobExecutionHandler slowHandler = new JobExecutionHandler() {
            @Override public JobType supportedType() { return JobType.DATA_PROCESSING; }
            @Override public String execute(Job job, int attempt) throws Exception {
                Thread.sleep(3000L);
                return "Done";
            }
        };

        TaskFlowProperties props = new TaskFlowProperties();
        props.setWorkerPoolSize(2);
        engine = new JobExecutionEngine(
            jobRepository, executionRepository, new JobHandlerRegistry(List.of(slowHandler)),
            new BackoffCalculator(), props
        );

        Job job = new Job();
        job.setId("job-timeout-1");
        job.setName("Slow Pipeline");
        job.setJobType(JobType.DATA_PROCESSING);
        job.setPriority(JobPriority.MEDIUM);
        job.setStatus(JobStatus.QUEUED);
        job.setMaxRetries(0);
        job.setTimeoutMs(150L);

        when(jobRepository.findById("job-timeout-1")).thenReturn(Optional.of(job));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(executionRepository.save(any(JobExecution.class))).thenAnswer(inv -> inv.getArgument(0));

        engine.executeJobTask("job-timeout-1");
        assertThat(job.getStatus()).isEqualTo(JobStatus.FAILED);
        assertThat(job.getLastError()).contains("ExecutionTimeoutException");
    }

    @Test
    void recoversInterruptedRunningJobsOnStartupBackToQueued() {
        TaskFlowProperties props = new TaskFlowProperties();
        props.setWorkerPoolSize(2);
        engine = new JobExecutionEngine(
            jobRepository, executionRepository, new JobHandlerRegistry(List.of()),
            new BackoffCalculator(), props
        );

        Job crashed = new Job();
        crashed.setId("job-crashed-1");
        crashed.setPriority(JobPriority.HIGH);
        crashed.setSequenceNumber(42L);
        crashed.setStatus(JobStatus.RUNNING);
        crashed.setAssignedWorker("taskflow-worker-1");
        crashed.setCreatedAt(Instant.now());
        JobExecution runningExecution = new JobExecution();
        runningExecution.setAttemptNumber(1);
        runningExecution.setStatus(ExecutionStatus.RUNNING);
        runningExecution.setStartedAt(Instant.now().minusSeconds(1));

        when(jobRepository.findByStatusInOrderByCreatedAtAsc(anyCollection())).thenReturn(List.of(crashed));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(executionRepository.findFirstByJob_IdAndStatusOrderByAttemptNumberDesc(
            "job-crashed-1", ExecutionStatus.RUNNING
        )).thenReturn(Optional.of(runningExecution));
        when(executionRepository.save(any(JobExecution.class))).thenAnswer(inv -> inv.getArgument(0));

        int recovered = engine.recoverInterruptedJobsOnStartup();

        assertThat(recovered).isEqualTo(1);
        assertThat(crashed.getStatus()).isEqualTo(JobStatus.QUEUED);
        assertThat(crashed.getAssignedWorker()).isNull();
        assertThat(runningExecution.getStatus()).isEqualTo(ExecutionStatus.INTERRUPTED);
        assertThat(runningExecution.getCompletedAt()).isNotNull();
        assertThat(engine.getInMemoryQueueSize()).isEqualTo(1);
    }

    @Test
    void respectsConfiguredConcurrencyLimitAcrossBoundedWorkerPool() throws Exception {
        int maxConcurrency = 2;
        AtomicInteger active = new AtomicInteger(0);
        AtomicInteger peakObserved = new AtomicInteger(0);
        CountDownLatch finished = new CountDownLatch(6);

        JobExecutionHandler trackingHandler = new JobExecutionHandler() {
            @Override public JobType supportedType() { return JobType.SYSTEM_HEALTH_CHECK; }
            @Override public String execute(Job job, int attempt) throws Exception {
                int current = active.incrementAndGet();
                peakObserved.accumulateAndGet(current, Math::max);
                try {
                    Thread.sleep(120L);
                } finally {
                    active.decrementAndGet();
                    finished.countDown();
                }
                return "OK";
            }
        };

        TaskFlowProperties props = new TaskFlowProperties();
        props.setWorkerPoolSize(maxConcurrency);
        engine = new JobExecutionEngine(
            jobRepository, executionRepository, new JobHandlerRegistry(List.of(trackingHandler)),
            new BackoffCalculator(), props
        );

        when(jobRepository.findByStatusInOrderByCreatedAtAsc(anyCollection())).thenReturn(List.of());
        when(jobRepository.findByStatusAndScheduledAtLessThanEqual(any(), any())).thenReturn(List.of());
        when(jobRepository.findByStatusAndNextRetryAtLessThanEqual(any(), any())).thenReturn(List.of());
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(executionRepository.save(any(JobExecution.class))).thenAnswer(inv -> inv.getArgument(0));
        Map<String, Job> jobs = new ConcurrentHashMap<>();
        when(jobRepository.findById(anyString()))
            .thenAnswer(invocation -> Optional.ofNullable(jobs.get(invocation.getArgument(0))));

        engine.startAndRecover();

        for (int i = 1; i <= 6; i++) {
            Job j = new Job();
            j.setId("job-conc-" + i);
            j.setName("Concurrent Task " + i);
            j.setSequenceNumber(i);
            j.setJobType(JobType.SYSTEM_HEALTH_CHECK);
            j.setPriority(JobPriority.MEDIUM);
            j.setStatus(JobStatus.QUEUED);
            j.setTimeoutMs(5000L);
            jobs.put(j.getId(), j);
            engine.enqueue(j);
        }

        assertThat(finished.await(5, TimeUnit.SECONDS)).isTrue();
        assertThat(peakObserved.get()).isLessThanOrEqualTo(maxConcurrency);
    }

    @Test
    void selectsHighestPriorityJobWhenWorkerCapacityBecomesAvailable() throws Exception {
        CountDownLatch firstStarted = new CountDownLatch(1);
        CountDownLatch releaseFirst = new CountDownLatch(1);
        CountDownLatch finished = new CountDownLatch(3);
        List<String> executionOrder = new CopyOnWriteArrayList<>();
        JobExecutionHandler orderedHandler = new JobExecutionHandler() {
            @Override public JobType supportedType() { return JobType.SYSTEM_HEALTH_CHECK; }
            @Override public String execute(Job job, int attempt) throws Exception {
                if ("first".equals(job.getId())) {
                    firstStarted.countDown();
                    if (!releaseFirst.await(5, TimeUnit.SECONDS)) {
                        throw new IllegalStateException("Test did not release first job.");
                    }
                }
                executionOrder.add(job.getId());
                finished.countDown();
                return "OK";
            }
        };

        TaskFlowProperties props = new TaskFlowProperties();
        props.setWorkerPoolSize(1);
        engine = new JobExecutionEngine(
            jobRepository, executionRepository, new JobHandlerRegistry(List.of(orderedHandler)),
            new BackoffCalculator(), props
        );
        when(jobRepository.findByStatusInOrderByCreatedAtAsc(anyCollection())).thenReturn(List.of());
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(executionRepository.save(any(JobExecution.class))).thenAnswer(inv -> inv.getArgument(0));

        Job first = queuedJob("first", JobPriority.LOW, 1);
        Job low = queuedJob("low", JobPriority.LOW, 2);
        Job high = queuedJob("high", JobPriority.CRITICAL, 3);
        when(jobRepository.findById(anyString())).thenAnswer(invocation -> {
            String id = invocation.getArgument(0);
            return Optional.of(List.of(first, low, high).stream()
                .filter(job -> job.getId().equals(id))
                .findFirst()
                .orElseThrow());
        });

        engine.startAndRecover();
        engine.enqueue(first);
        assertThat(firstStarted.await(3, TimeUnit.SECONDS)).isTrue();
        engine.enqueue(low);
        Thread.sleep(100L);
        engine.enqueue(high);
        releaseFirst.countDown();

        assertThat(finished.await(5, TimeUnit.SECONDS)).isTrue();
        assertThat(executionOrder).containsExactly("first", "high", "low");
    }

    private Job queuedJob(String id, JobPriority priority, long sequence) {
        Job job = new Job();
        job.setId(id);
        job.setName(id);
        job.setSequenceNumber(sequence);
        job.setJobType(JobType.SYSTEM_HEALTH_CHECK);
        job.setPriority(priority);
        job.setStatus(JobStatus.QUEUED);
        job.setTimeoutMs(5000L);
        return job;
    }
}
