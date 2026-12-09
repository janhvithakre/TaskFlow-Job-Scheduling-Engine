package com.taskflow.service;

import com.taskflow.dto.CreateJobRequest;
import com.taskflow.dto.JobResponse;
import com.taskflow.model.JobPriority;
import com.taskflow.model.JobType;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class DemoScenarioService {

    private final JobService jobService;

    public DemoScenarioService(JobService jobService) {
        this.jobService = jobService;
    }

    public List<JobResponse> seedScenario(String scenario) {
        if (scenario == null || scenario.isBlank()) {
            throw new IllegalArgumentException("Scenario identifier is required.");
        }
        return switch (scenario.trim().toLowerCase()) {
            case "ecommerce-orders" -> seedEcommerceOrders();
            case "payment-recovery" -> seedPaymentRecovery();
            case "batch-processing" -> seedBatchProcessing();
            default -> throw new IllegalArgumentException(
                "Unknown scenario '" + scenario + "'. Allowed: ecommerce-orders, payment-recovery, batch-processing."
            );
        };
    }

    private List<JobResponse> seedEcommerceOrders() {
        List<CreateJobRequest> requests = List.of(
            new CreateJobRequest(
                "Archive Quarterly Marketing Leads",
                "Low-priority synthetic archival job demonstrating priority preemption.",
                JobType.DATA_PROCESSING, JobPriority.LOW, null, 2, 1000L, 2.0, 12000L, 12000L, null, 0,
                "Scenario 1: E-Commerce Orders"
            ),
            new CreateJobRequest(
                "Order #90412 — Invoice PDF Generation",
                "Medium-priority synthetic invoice generation.",
                JobType.REPORT_GENERATION, JobPriority.MEDIUM, null, 3, 1000L, 2.0, 12000L, 12000L, null, 0,
                "Scenario 1: E-Commerce Orders"
            ),
            new CreateJobRequest(
                "Order #90415 — Express Warehouse Allocation (FIFO #1)",
                "First HIGH-priority order proving FIFO tie-breaking.",
                JobType.DATA_PROCESSING, JobPriority.HIGH, null, 3, 1000L, 2.0, 12000L, 12000L, null, 0,
                "Scenario 1: E-Commerce Orders"
            ),
            new CreateJobRequest(
                "Order #90416 — Express Warehouse Allocation (FIFO #2)",
                "Second HIGH-priority order preserving FIFO sequence.",
                JobType.DATA_PROCESSING, JobPriority.HIGH, null, 3, 1000L, 2.0, 12000L, 12000L, null, 0,
                "Scenario 1: E-Commerce Orders"
            ),
            new CreateJobRequest(
                "Fraud Risk & Card Hold Verification",
                "CRITICAL verification preempting queued work immediately.",
                JobType.FILE_VALIDATION, JobPriority.CRITICAL, null, 3, 800L, 2.0, 10000L, 10000L, null, 0,
                "Scenario 1: E-Commerce Orders"
            )
        );
        return requests.stream().map(jobService::createJob).toList();
    }

    private List<JobResponse> seedPaymentRecovery() {
        List<JobResponse> created = new ArrayList<>();
        created.add(jobService.createJob(new CreateJobRequest(
            "Payment Settlement #TX-7721 (Auto-Recovery)",
            "Controlled transient failure on attempts 1 & 2, exponential backoff recovery on attempt 3.",
            JobType.NOTIFICATION_SIMULATION, JobPriority.CRITICAL, null, 3, 800L, 2.0, 10000L, 10000L, null, 2,
            "Scenario 2: Payment Failure Recovery"
        )));
        created.add(jobService.createJob(new CreateJobRequest(
            "Ledger Reconciliation Webhook (Retry Exhaustion)",
            "Deterministic transient failure exceeding maxRetries (1) for manual triage.",
            JobType.NOTIFICATION_SIMULATION, JobPriority.HIGH, null, 1, 700L, 2.0, 8000L, 10000L, null, 3,
            "Scenario 2: Payment Failure Recovery"
        )));
        return created;
    }

    private List<JobResponse> seedBatchProcessing() {
        List<JobResponse> created = new ArrayList<>();
        for (int i = 1; i <= 10; i++) {
            JobType type = (i % 3 == 0) ? JobType.FILE_VALIDATION : JobType.DATA_PROCESSING;
            JobPriority priority = i <= 2 ? JobPriority.HIGH : (i <= 7 ? JobPriority.MEDIUM : JobPriority.LOW);
            created.add(jobService.createJob(new CreateJobRequest(
                String.format("Batch Partition #%02d", i),
                "Synthetic partition " + i + " of 10 demonstrating bounded worker pool concurrency.",
                type, priority, null, 2, 1000L, 2.0, 12000L, 15000L, null, 0,
                "Scenario 3: Batch Data Processing"
            )));
        }
        return created;
    }
}
