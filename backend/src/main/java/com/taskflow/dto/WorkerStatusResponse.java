package com.taskflow.dto;

import com.taskflow.model.JobPriority;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;

public record WorkerStatusResponse(
    String workerId,
    String threadName,
    String state,
    String currentJobId,
    String currentJobName,
    JobPriority currentJobPriority,
    Instant currentJobStartedAt,
    long jobsCompleted,
    long jobsFailed,
    long totalBusyTimeMs,
    int utilisationPercent
) {
    public record DemoSeedRequest(@NotBlank String scenario) {}
}
