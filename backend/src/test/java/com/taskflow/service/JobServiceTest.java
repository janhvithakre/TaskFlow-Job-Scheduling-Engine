package com.taskflow.service;

import com.taskflow.config.TaskFlowProperties;
import com.taskflow.dto.CreateJobRequest;
import com.taskflow.dto.JobResponse;
import com.taskflow.engine.JobExecutionEngine;
import com.taskflow.exception.InvalidJobStateException;
import com.taskflow.model.*;
import com.taskflow.repository.JobExecutionRepository;
import com.taskflow.repository.JobRepository;
import com.taskflow.repository.RetryPolicyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class JobServiceTest {

    @Mock private JobRepository jobRepository;
    @Mock private JobExecutionRepository executionRepository;
    @Mock private RetryPolicyRepository retryPolicyRepository;
    @Mock private JobExecutionEngine executionEngine;

    private JobService jobService;
    private TaskFlowProperties properties;

    @BeforeEach
    void setUp() {
        properties = new TaskFlowProperties();
        properties.setMaxActiveJobs(50);
        jobService = new JobService(
            jobRepository, executionRepository, retryPolicyRepository, executionEngine, properties
        );
    }

    @Test
    void createsImmediateJobAsQueuedAndEnqueuesInEngine() {
        when(jobRepository.countByStatusIn(anyCollection())).thenReturn(0L);
        when(retryPolicyRepository.findByDefaultPolicyTrue()).thenReturn(Optional.empty());
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> {
            Job j = inv.getArgument(0);
            j.setId("job-test1");
            return j;
        });

        CreateJobRequest req = new CreateJobRequest(
            "Daily Report", "Test", JobType.REPORT_GENERATION, JobPriority.HIGH,
            null, 3, 1000L, 2.0, 10000L, 10000L, null, 0, null
        );

        JobResponse res = jobService.createJob(req);
        assertThat(res.status()).isEqualTo(JobStatus.QUEUED);
        verify(executionEngine, times(1)).enqueue(any(Job.class));
    }

    @Test
    void createsFutureJobAsScheduledWithoutImmediateEnqueue() {
        when(jobRepository.countByStatusIn(anyCollection())).thenReturn(0L);
        when(retryPolicyRepository.findByDefaultPolicyTrue()).thenReturn(Optional.empty());
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateJobRequest req = new CreateJobRequest(
            "Future Audit", "Scheduled", JobType.FILE_VALIDATION, JobPriority.MEDIUM,
            Instant.now().plusSeconds(120), 2, 1000L, 2.0, 10000L, 10000L, null, 0, null
        );

        JobResponse res = jobService.createJob(req);
        assertThat(res.status()).isEqualTo(JobStatus.SCHEDULED);
        verify(executionEngine, never()).enqueue(any(Job.class));
    }

    @Test
    void promotesScheduledJobAndEnqueuesItForImmediateExecution() {
        Job scheduled = new Job();
        scheduled.setId("job-scheduled");
        scheduled.setStatus(JobStatus.SCHEDULED);
        scheduled.setScheduledAt(Instant.now().plusSeconds(120));

        when(jobRepository.findById("job-scheduled")).thenReturn(Optional.of(scheduled));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));

        JobResponse result = jobService.runScheduledJobNow("job-scheduled");

        assertThat(result.status()).isEqualTo(JobStatus.QUEUED);
        assertThat(scheduled.getScheduledAt()).isBeforeOrEqualTo(Instant.now());
        verify(executionEngine).enqueue(scheduled);
    }

    @Test
    void enforcesActiveJobCapToPreventUnrestrictedResourceConsumption() {
        when(jobRepository.countByStatusIn(anyCollection())).thenReturn(50L);

        CreateJobRequest req = new CreateJobRequest(
            "Overflow Job", "Cap test", JobType.SYSTEM_HEALTH_CHECK, JobPriority.LOW,
            null, 1, 500L, 2.0, 2000L, 5000L, null, 0, null
        );

        assertThatThrownBy(() -> jobService.createJob(req))
            .isInstanceOf(InvalidJobStateException.class)
            .hasMessageContaining("Active job limit reached");
    }

    @Test
    void cancelsQueuedJobAndRejectsCancellingCompletedJob() {
        Job queued = new Job();
        queued.setId("job-q1");
        queued.setStatus(JobStatus.QUEUED);

        when(jobRepository.findById("job-q1")).thenReturn(Optional.of(queued));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));

        JobResponse cancelled = jobService.cancelJob("job-q1");
        assertThat(cancelled.status()).isEqualTo(JobStatus.CANCELLED);

        Job completed = new Job();
        completed.setId("job-c1");
        completed.setStatus(JobStatus.COMPLETED);
        when(jobRepository.findById("job-c1")).thenReturn(Optional.of(completed));

        assertThatThrownBy(() -> jobService.cancelJob("job-c1"))
            .isInstanceOf(InvalidJobStateException.class);
    }

    @Test
    void manualRetryResetsFailedJobAndEnqueues() {
        Job failed = new Job();
        failed.setId("job-f1");
        failed.setStatus(JobStatus.FAILED);
        failed.setRetryCount(3);
        failed.setLastError("Transient failure");

        when(jobRepository.findById("job-f1")).thenReturn(Optional.of(failed));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));

        JobResponse retried = jobService.manualRetryJob("job-f1");
        assertThat(retried.status()).isEqualTo(JobStatus.QUEUED);
        assertThat(retried.retryCount()).isZero();
        assertThat(retried.lastError()).isNull();
        verify(executionEngine, times(1)).enqueue(failed);
    }
}
