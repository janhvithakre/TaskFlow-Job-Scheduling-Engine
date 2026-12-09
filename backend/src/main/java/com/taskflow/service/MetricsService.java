package com.taskflow.service;

import com.taskflow.dto.MetricsResponse;
import com.taskflow.engine.JobExecutionEngine;
import com.taskflow.model.JobStatus;
import com.taskflow.repository.JobExecutionRepository;
import com.taskflow.repository.JobRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MetricsService {

    private final JobRepository jobRepository;
    private final JobExecutionRepository executionRepository;
    private final JobExecutionEngine executionEngine;

    public MetricsService(
        JobRepository jobRepository,
        JobExecutionRepository executionRepository,
        JobExecutionEngine executionEngine
    ) {
        this.jobRepository = jobRepository;
        this.executionRepository = executionRepository;
        this.executionEngine = executionEngine;
    }

    @Transactional(readOnly = true)
    public MetricsResponse computeLiveMetrics() {
        long total = jobRepository.count();
        long completed = jobRepository.countByStatus(JobStatus.COMPLETED);
        long running = jobRepository.countByStatus(JobStatus.RUNNING);
        long queued = jobRepository.countByStatus(JobStatus.QUEUED);
        long scheduled = jobRepository.countByStatus(JobStatus.SCHEDULED);
        long failed = jobRepository.countByStatus(JobStatus.FAILED);
        long retrying = jobRepository.countByStatus(JobStatus.RETRYING);
        long cancelled = jobRepository.countByStatus(JobStatus.CANCELLED);

        long terminal = completed + failed;
        double successRate = terminal > 0 ? Math.round((completed * 1000.0) / terminal) / 10.0 : 100.0;

        Double avgDur = executionRepository.findAverageDurationMs();
        long averageDurationMs = avgDur != null ? Math.round(avgDur) : 0L;

        int activeWorkers = executionEngine.getActiveWorkerCount();
        int maxWorkers = executionEngine.getMaxWorkerCount();
        int utilPct = maxWorkers > 0 ? (int) Math.round((activeWorkers * 100.0) / maxWorkers) : 0;

        return new MetricsResponse(
            total,
            completed,
            running,
            queued,
            scheduled,
            failed,
            retrying,
            cancelled,
            successRate,
            averageDurationMs,
            activeWorkers,
            maxWorkers,
            utilPct,
            executionRepository.count()
        );
    }
}
