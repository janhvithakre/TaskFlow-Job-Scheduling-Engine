package com.taskflow.dto;

import com.taskflow.model.ExecutionStatus;
import com.taskflow.model.JobExecution;
import com.taskflow.model.JobPriority;
import com.taskflow.model.JobType;

import java.time.Instant;

public record JobExecutionResponse(
    String id,
    String jobId,
    String jobName,
    JobType jobType,
    JobPriority priority,
    int attemptNumber,
    String workerThread,
    ExecutionStatus status,
    Instant startedAt,
    Instant completedAt,
    Long durationMs,
    String errorMessage,
    String outputSummary
) {
    public static JobExecutionResponse from(JobExecution exec) {
        return new JobExecutionResponse(
            exec.getId(),
            exec.getJob().getId(),
            exec.getJob().getName(),
            exec.getJob().getJobType(),
            exec.getJob().getPriority(),
            exec.getAttemptNumber(),
            exec.getWorkerThread(),
            exec.getStatus(),
            exec.getStartedAt(),
            exec.getCompletedAt(),
            exec.getDurationMs(),
            exec.getErrorMessage(),
            exec.getOutputSummary()
        );
    }
}
