package com.taskflow.controller;

import com.taskflow.model.RetryPolicy;
import com.taskflow.repository.RetryPolicyRepository;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/retry-policies")
public class RetryPolicyController {

    private final RetryPolicyRepository repository;

    public RetryPolicyController(RetryPolicyRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public ResponseEntity<List<RetryPolicy>> listPolicies() {
        return ResponseEntity.ok(repository.findAll());
    }

    @PutMapping("/{id}")
    public ResponseEntity<RetryPolicy> updatePolicy(@PathVariable String id, @Valid @RequestBody RetryPolicy updated) {
        return repository.findById(id)
            .map(existing -> {
                existing.setMaxRetries(updated.getMaxRetries());
                existing.setBaseDelayMs(updated.getBaseDelayMs());
                existing.setBackoffMultiplier(updated.getBackoffMultiplier());
                existing.setMaxDelayMs(updated.getMaxDelayMs());
                existing.setDefaultPolicy(updated.isDefaultPolicy());
                return ResponseEntity.ok(repository.save(existing));
            })
            .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
