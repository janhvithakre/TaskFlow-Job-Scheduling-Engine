package com.taskflow.controller;

import com.taskflow.dto.JobResponse;
import com.taskflow.dto.WorkerStatusResponse.DemoSeedRequest;
import com.taskflow.service.DemoScenarioService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/demo")
public class DemoController {

    private final DemoScenarioService demoScenarioService;

    public DemoController(DemoScenarioService demoScenarioService) {
        this.demoScenarioService = demoScenarioService;
    }

    @PostMapping("/seed")
    public ResponseEntity<List<JobResponse>> seedDemo(@Valid @RequestBody DemoSeedRequest request) {
        List<JobResponse> created = demoScenarioService.seedScenario(request.scenario());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }
}
