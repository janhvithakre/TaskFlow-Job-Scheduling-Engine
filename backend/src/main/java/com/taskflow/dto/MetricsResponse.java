package com.taskflow.dto;

public record MetricsResponse(
    long totalJobs,
    long successfulJobs,
    long runningJobs,
    long pendingJobs,
    long scheduledJobs,
    long failedJobs,
    long retryingJobs,
    long cancelledJobs,
    double successRate,
    long averageExecutionTimeMs,
    int activeWorkerThreads,
    int maxWorkerThreads,
    int workerUtilisationPercent,
    long totalExecutions
) {}
