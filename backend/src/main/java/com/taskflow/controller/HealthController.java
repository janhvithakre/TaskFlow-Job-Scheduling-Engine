package com.taskflow.controller;

import com.taskflow.engine.JobExecutionEngine;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/health")
public class HealthController {

    private final JobExecutionEngine executionEngine;

    public HealthController(JobExecutionEngine executionEngine) {
        this.executionEngine = executionEngine;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", "UP");
        body.put("service", "taskflow-execution-engine");
        body.put("timestamp", Instant.now().toString());
        body.put("activeWorkers", executionEngine.getActiveWorkerCount());
        body.put("maxWorkers", executionEngine.getMaxWorkerCount());
        body.put("queuedJobs", executionEngine.getInMemoryQueueSize());
        return ResponseEntity.ok(body);
    }
}
