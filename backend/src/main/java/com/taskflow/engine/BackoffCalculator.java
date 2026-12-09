package com.taskflow.engine;

import org.springframework.stereotype.Component;

/**
 * Deterministic exponential backoff calculator with maximum delay ceiling:
 * delay(attempt) = min(baseDelayMs * multiplier^(attempt - 1), maxDelayMs)
 */
@Component
public class BackoffCalculator {

    public long calculateDelayMs(int retryAttemptNumber, long baseDelayMs, double multiplier, long maxDelayMs) {
        if (retryAttemptNumber < 1) {
            throw new IllegalArgumentException("retryAttemptNumber must be >= 1");
        }
        if (baseDelayMs < 1 || maxDelayMs < 1) {
            throw new IllegalArgumentException("Delay bounds must be positive");
        }
        double effectiveMultiplier = Math.max(1.0, multiplier);
        double computed = baseDelayMs * Math.pow(effectiveMultiplier, retryAttemptNumber - 1);
        if (Double.isInfinite(computed) || computed > maxDelayMs) {
            return maxDelayMs;
        }
        return Math.max(1L, Math.round(computed));
    }
}
