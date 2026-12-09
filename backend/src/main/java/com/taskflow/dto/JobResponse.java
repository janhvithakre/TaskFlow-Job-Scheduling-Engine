package com.taskflow.dto;

import com.taskflow.model.Job;
import com.taskflow.model.JobPriority;
import com.taskflow.model.JobStatus;
import com.taskflow.model.JobType;

import java.time.Instant;

public record JobResponse(
    String id,
    long sequenceNumber,
    String name,
    String description,
    JobType jobType,
    JobPriority priority,
    JobStatus status,
    Instant scheduledAt,
    Instant createdAt,
    Instant startedAt,
    Instant completedAt,
    Instant nextRetryAt,
    int retryCount,
    int maxRetries,
    long retryDelayMs,
    double backoffMultiplier,
    long maxRetryDelayMs,
    long timeoutMs,
    Long executionDurationMs,
    String lastError,
    String assignedWorker,
    String retryPolicyId,
    String scenarioTag
) {
    public static JobResponse from(Job job) {
        return new JobResponse(
            job.getId(),
            job.getSequenceNumber(),
            job.getName(),
            job.getDescription(),
            job.getJobType(),
            job.getPriority(),
            job.getStatus(),
            job.getScheduledAt(),
            job.getCreatedAt(),
            job.getStartedAt(),
            job.getCompletedAt(),
            job.getNextRetryAt(),
            job.getRetryCount(),
            job.getMaxRetries(),
            job.getRetryDelayMs(),
            job.getBackoffMultiplier(),
            job.getMaxRetryDelayMs(),
            job.getTimeoutMs(),
            job.getExecutionDurationMs(),
            job.getLastError(),
            job.getAssignedWorker(),
            job.getRetryPolicy() != null ? job.getRetryPolicy().getId() : null,
            job.getScenarioTag()
        );
    }
}
