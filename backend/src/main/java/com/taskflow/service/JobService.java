package com.taskflow.service;

import com.taskflow.config.TaskFlowProperties;
import com.taskflow.dto.CreateJobRequest;
import com.taskflow.dto.JobExecutionResponse;
import com.taskflow.dto.JobResponse;
import com.taskflow.engine.JobExecutionEngine;
import com.taskflow.exception.InvalidJobStateException;
import com.taskflow.exception.JobNotFoundException;
import com.taskflow.model.*;
import com.taskflow.repository.JobExecutionRepository;
import com.taskflow.repository.JobRepository;
import com.taskflow.repository.RetryPolicyRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantLock;

@Service
public class JobService {

    private final JobRepository jobRepository;
    private final JobExecutionRepository executionRepository;
    private final RetryPolicyRepository retryPolicyRepository;
    private final JobExecutionEngine executionEngine;
    private final TaskFlowProperties properties;
    private final AtomicLong sequenceGenerator = new AtomicLong(1000L);
    private final ReentrantLock activeJobAdmissionLock = new ReentrantLock();

    public JobService(
        JobRepository jobRepository,
        JobExecutionRepository executionRepository,
        RetryPolicyRepository retryPolicyRepository,
        JobExecutionEngine executionEngine,
        TaskFlowProperties properties
    ) {
        this.jobRepository = jobRepository;
        this.executionRepository = executionRepository;
        this.retryPolicyRepository = retryPolicyRepository;
        this.executionEngine = executionEngine;
        this.properties = properties;
        this.sequenceGenerator.set(Math.max(this.sequenceGenerator.get(), jobRepository.findMaxSequenceNumber()));
    }

    @Transactional
    public JobResponse createJob(CreateJobRequest req) {
        boolean releaseAdmissionLockOnExit = lockAdmissionUntilTransactionCompletes();
        try {
            long activeCount = jobRepository.countByStatusIn(
                List.of(JobStatus.SCHEDULED, JobStatus.QUEUED, JobStatus.RUNNING, JobStatus.RETRYING)
            );
            if (activeCount >= properties.getMaxActiveJobs()) {
                throw new InvalidJobStateException(
                    "Active job limit reached (" + properties.getMaxActiveJobs() + "). Wait for running jobs to complete."
                );
            }

            RetryPolicy policy = resolveRetryPolicy(req.retryPolicyId());
            Instant now = Instant.now();
            Instant scheduledAt = req.scheduledAt() != null ? req.scheduledAt() : now;
            boolean isFuture = scheduledAt.isAfter(now.plusSeconds(1));

            Job job = new Job();
            job.setSequenceNumber(sequenceGenerator.incrementAndGet());
            String normalizedName = req.name() == null ? "" : req.name().trim();
            if (normalizedName.length() < 3) {
                throw new IllegalArgumentException("Job name must contain at least 3 non-whitespace characters.");
            }
            job.setName(normalizedName);
            job.setDescription(req.description() != null ? req.description().trim() : "");
            job.setJobType(req.jobType());
            job.setPriority(req.priority());
            job.setStatus(isFuture ? JobStatus.SCHEDULED : JobStatus.QUEUED);
            job.setScheduledAt(scheduledAt);
            job.setCreatedAt(now);
            job.setMaxRetries(req.maxRetries() != null ? req.maxRetries() : policy.getMaxRetries());
            job.setRetryDelayMs(req.retryDelayMs() != null ? req.retryDelayMs() : policy.getBaseDelayMs());
            job.setBackoffMultiplier(req.backoffMultiplier() != null ? req.backoffMultiplier() : policy.getBackoffMultiplier());
            job.setMaxRetryDelayMs(req.maxRetryDelayMs() != null ? req.maxRetryDelayMs() : policy.getMaxDelayMs());
            job.setTimeoutMs(req.timeoutMs() != null ? req.timeoutMs() : 15000L);
            job.setSimulatedFailAttempts(req.simulatedFailAttempts() != null ? req.simulatedFailAttempts() : 0);
            job.setScenarioTag(req.scenarioTag());
            job.setRetryPolicy(policy);

            Job saved = jobRepository.save(job);
            if (saved.getStatus() == JobStatus.QUEUED) {
                enqueueAfterCommit(saved);
            }
            return JobResponse.from(saved);
        } finally {
            if (releaseAdmissionLockOnExit) {
                activeJobAdmissionLock.unlock();
            }
        }
    }

    @Transactional(readOnly = true)
    public Page<JobResponse> listJobs(JobStatus status, JobPriority priority, String search, Pageable pageable) {
        String normalizedSearch = (search != null && !search.isBlank()) ? search.trim() : null;
        return jobRepository.searchJobs(status, priority, normalizedSearch, pageable)
            .map(JobResponse::from);
    }

    @Transactional(readOnly = true)
    public JobResponse getJob(String id) {
        Job job = jobRepository.findById(id).orElseThrow(() -> new JobNotFoundException(id));
        return JobResponse.from(job);
    }

    @Transactional
    public JobResponse cancelJob(String id) {
        Job job = jobRepository.findById(id).orElseThrow(() -> new JobNotFoundException(id));
        if (!job.getStatus().canCancel()) {
            throw new InvalidJobStateException("Cannot cancel job in state: " + job.getStatus());
        }
        job.setStatus(JobStatus.CANCELLED);
        job.setNextRetryAt(null);
        job.setCompletedAt(Instant.now());
        return JobResponse.from(jobRepository.save(job));
    }

    @Transactional
    public JobResponse runScheduledJobNow(String id) {
        Job job = jobRepository.findById(id).orElseThrow(() -> new JobNotFoundException(id));
        if (job.getStatus() != JobStatus.SCHEDULED) {
            throw new InvalidJobStateException("Only SCHEDULED jobs can be started immediately (current: " + job.getStatus() + ")");
        }
        job.setStatus(JobStatus.QUEUED);
        job.setScheduledAt(Instant.now());
        Job saved = jobRepository.save(job);
        enqueueAfterCommit(saved);
        return JobResponse.from(saved);
    }

    @Transactional
    public JobResponse manualRetryJob(String id) {
        boolean releaseAdmissionLockOnExit = lockAdmissionUntilTransactionCompletes();
        try {
            Job job = jobRepository.findById(id).orElseThrow(() -> new JobNotFoundException(id));
            if (!job.getStatus().canManualRetry()) {
                throw new InvalidJobStateException(
                    "Only FAILED or CANCELLED jobs can be retried (current: " + job.getStatus() + ")"
                );
            }
            long activeCount = jobRepository.countByStatusIn(
                List.of(JobStatus.SCHEDULED, JobStatus.QUEUED, JobStatus.RUNNING, JobStatus.RETRYING)
            );
            if (activeCount >= properties.getMaxActiveJobs()) {
                throw new InvalidJobStateException("Active job limit reached (" + properties.getMaxActiveJobs() + ").");
            }
            job.setStatus(JobStatus.QUEUED);
            job.setRetryCount(0);
            job.setNextRetryAt(null);
            job.setCompletedAt(null);
            job.setLastError(null);
            job.setSimulatedFailAttempts(0);
            job.setSequenceNumber(sequenceGenerator.incrementAndGet());

            Job saved = jobRepository.save(job);
            enqueueAfterCommit(saved);
            return JobResponse.from(saved);
        } finally {
            if (releaseAdmissionLockOnExit) {
                activeJobAdmissionLock.unlock();
            }
        }
    }

    @Transactional(readOnly = true)
    public List<JobExecutionResponse> getJobExecutions(String jobId) {
        if (!jobRepository.existsById(jobId)) {
            throw new JobNotFoundException(jobId);
        }
        return executionRepository.findByJobIdOrderByAttemptNumberAsc(jobId)
            .stream()
            .map(JobExecutionResponse::from)
            .toList();
    }

    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<JobExecutionResponse> listRecentExecutions(
        org.springframework.data.domain.Pageable pageable
    ) {
        return executionRepository.findRecentWithJob(pageable).map(JobExecutionResponse::from);
    }

    private RetryPolicy resolveRetryPolicy(String policyId) {
        if (policyId != null && !policyId.isBlank()) {
            return retryPolicyRepository.findById(policyId)
                .orElseThrow(() -> new IllegalArgumentException("Unknown retry policy: " + policyId));
        }
        return fallbackDefaultPolicy();
    }

    private RetryPolicy fallbackDefaultPolicy() {
        return retryPolicyRepository.findByDefaultPolicyTrue()
            .orElseGet(() -> new RetryPolicy("Transient Default", "Fallback policy", 3, 1000L, 2.0, 16000L, true));
    }

    private void enqueueAfterCommit(Job job) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            executionEngine.enqueue(job);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                executionEngine.enqueue(job);
            }
        });
    }

    private boolean lockAdmissionUntilTransactionCompletes() {
        activeJobAdmissionLock.lock();
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            return true;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                activeJobAdmissionLock.unlock();
            }
        });
        return false;
    }
}
