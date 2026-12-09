package com.taskflow.repository;

import com.taskflow.model.Job;
import com.taskflow.model.JobPriority;
import com.taskflow.model.JobStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface JobRepository extends JpaRepository<Job, String> {

    long countByStatus(JobStatus status);

    long countByStatusIn(Collection<JobStatus> statuses);

    @Query("SELECT COALESCE(MAX(j.sequenceNumber), 1000) FROM Job j")
    @Transactional(readOnly = true)
    long findMaxSequenceNumber();

    List<Job> findByStatusInOrderByCreatedAtAsc(Collection<JobStatus> statuses);

    List<Job> findByStatusAndScheduledAtLessThanEqual(JobStatus status, Instant cutoff);

    List<Job> findByStatusAndNextRetryAtLessThanEqual(JobStatus status, Instant cutoff);

    @Query("""
        SELECT j FROM Job j
        WHERE (:status IS NULL OR j.status = :status)
          AND (:priority IS NULL OR j.priority = :priority)
          AND (:search IS NULL OR LOWER(j.name) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(j.id) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<Job> searchJobs(
        @Param("status") JobStatus status,
        @Param("priority") JobPriority priority,
        @Param("search") String search,
        Pageable pageable
    );
}
