package com.taskflow.dto;

import com.taskflow.model.JobPriority;
import com.taskflow.model.JobType;
import jakarta.validation.constraints.*;

import java.time.Instant;

public record CreateJobRequest(
    @NotBlank(message = "Job name is required")
    @Size(min = 3, max = 120, message = "Job name must be between 3 and 120 characters")
    String name,

    @Size(max = 500, message = "Description must not exceed 500 characters")
    String description,

    @NotNull(message = "Job type is required")
    JobType jobType,

    @NotNull(message = "Priority is required")
    JobPriority priority,

    Instant scheduledAt,

    @Min(value = 0, message = "maxRetries must be >= 0")
    @Max(value = 10, message = "maxRetries must be <= 10")
    Integer maxRetries,

    @Min(value = 100, message = "retryDelayMs must be >= 100")
    @Max(value = 60000, message = "retryDelayMs must be <= 60000")
    Long retryDelayMs,

    @DecimalMin(value = "1.0", message = "backoffMultiplier must be >= 1.0")
    @DecimalMax(value = "5.0", message = "backoffMultiplier must be <= 5.0")
    Double backoffMultiplier,

    @Min(value = 500, message = "maxRetryDelayMs must be >= 500")
    @Max(value = 300000, message = "maxRetryDelayMs must be <= 300000")
    Long maxRetryDelayMs,

    @Min(value = 500, message = "timeoutMs must be >= 500")
    @Max(value = 60000, message = "timeoutMs must be <= 60000")
    Long timeoutMs,

    String retryPolicyId,

    @Min(value = 0, message = "simulatedFailAttempts must be >= 0")
    @Max(value = 5, message = "simulatedFailAttempts must be <= 5")
    Integer simulatedFailAttempts,

    @Size(max = 100)
    String scenarioTag
) {}
