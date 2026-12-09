package com.taskflow.config;

import com.taskflow.model.RetryPolicy;
import com.taskflow.repository.RetryPolicyRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private final RetryPolicyRepository retryPolicyRepository;

    public DataInitializer(RetryPolicyRepository retryPolicyRepository) {
        this.retryPolicyRepository = retryPolicyRepository;
    }

    @Override
    public void run(String... args) {
        if (retryPolicyRepository.count() == 0) {
            retryPolicyRepository.saveAll(List.of(
                new RetryPolicy(
                    "Standard Exponential",
                    "Balanced exponential backoff for general background tasks and report pipelines.",
                    3, 1000L, 2.0, 16000L, true
                ),
                new RetryPolicy(
                    "Fast Recovery (Critical)",
                    "Rapid initial retry cadence for time-sensitive order and settlement tasks.",
                    5, 600L, 2.0, 12000L, false
                ),
                new RetryPolicy(
                    "Conservative Batch",
                    "Wider backoff intervals for heavy ETL workloads to avoid downstream saturation.",
                    4, 2000L, 2.5, 30000L, false
                ),
                new RetryPolicy(
                    "Fail Fast (No Retry)",
                    "Executes once without automatic retries for non-idempotent diagnostics.",
                    0, 1000L, 1.0, 1000L, false
                )
            ));
        }
    }
}
