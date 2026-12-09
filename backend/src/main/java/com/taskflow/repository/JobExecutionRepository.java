package com.taskflow.repository;

import com.taskflow.model.JobExecution;
import com.taskflow.model.ExecutionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface JobExecutionRepository extends JpaRepository<JobExecution, String> {

    List<JobExecution> findByJobIdOrderByAttemptNumberAsc(String jobId);

    Optional<JobExecution> findFirstByJob_IdAndStatusOrderByAttemptNumberDesc(String jobId, ExecutionStatus status);

    @Query(value = "SELECT e FROM JobExecution e JOIN FETCH e.job ORDER BY e.startedAt DESC",
        countQuery = "SELECT COUNT(e) FROM JobExecution e")
    org.springframework.data.domain.Page<JobExecution> findRecentWithJob(
        org.springframework.data.domain.Pageable pageable
    );

    @Query("SELECT AVG(e.durationMs) FROM JobExecution e WHERE e.durationMs IS NOT NULL")
    Double findAverageDurationMs();
}
