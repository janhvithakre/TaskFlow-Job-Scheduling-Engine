package com.taskflow.controller;

import com.taskflow.dto.WorkerStatusResponse;
import com.taskflow.engine.JobExecutionEngine;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/workers")
public class WorkerController {

    private final JobExecutionEngine executionEngine;

    public WorkerController(JobExecutionEngine executionEngine) {
        this.executionEngine = executionEngine;
    }

    @GetMapping
    public ResponseEntity<List<WorkerStatusResponse>> getWorkers() {
        return ResponseEntity.ok(executionEngine.getWorkerSnapshots());
    }
}
