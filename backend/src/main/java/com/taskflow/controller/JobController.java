package com.taskflow.controller;

import com.taskflow.dto.CreateJobRequest;
import com.taskflow.dto.JobExecutionResponse;
import com.taskflow.dto.JobResponse;
import com.taskflow.model.JobPriority;
import com.taskflow.model.JobStatus;
import com.taskflow.service.JobService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/jobs")
public class JobController {

    private final JobService jobService;

    public JobController(JobService jobService) {
        this.jobService = jobService;
    }

    @GetMapping
    public ResponseEntity<Page<JobResponse>> listJobs(
        @RequestParam(required = false) JobStatus status,
        @RequestParam(required = false) JobPriority priority,
        @RequestParam(required = false) String search,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(100, Math.max(1, size));
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));
        return ResponseEntity.ok(jobService.listJobs(status, priority, search, pageable));
    }

    @PostMapping
    public ResponseEntity<JobResponse> createJob(@Valid @RequestBody CreateJobRequest request) {
        JobResponse created = jobService.createJob(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/{id}")
    public ResponseEntity<JobResponse> getJob(@PathVariable String id) {
        return ResponseEntity.ok(jobService.getJob(id));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<JobResponse> cancelJob(@PathVariable String id) {
        return ResponseEntity.ok(jobService.cancelJob(id));
    }

    @PostMapping("/{id}/retry")
    public ResponseEntity<JobResponse> retryJob(@PathVariable String id) {
        return ResponseEntity.ok(jobService.manualRetryJob(id));
    }

    @PostMapping("/{id}/run-now")
    public ResponseEntity<JobResponse> runScheduledJobNow(@PathVariable String id) {
        return ResponseEntity.ok(jobService.runScheduledJobNow(id));
    }

    @GetMapping("/{id}/executions")
    public ResponseEntity<List<JobExecutionResponse>> getJobExecutions(@PathVariable String id) {
        return ResponseEntity.ok(jobService.getJobExecutions(id));
    }
}
