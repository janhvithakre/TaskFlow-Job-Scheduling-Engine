package com.taskflow.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

import java.util.UUID;

@Entity
@Table(name = "retry_policies", indexes = {
    @Index(name = "idx_retry_policy_name", columnList = "name", unique = true)
})
public class RetryPolicy {

    @Id
    @Column(length = 36, nullable = false, updatable = false)
    private String id;

    @NotBlank
    @Column(nullable = false, unique = true, length = 80)
    private String name;

    @Column(length = 300)
    private String description;

    @Min(0)
    @Max(10)
    @Column(nullable = false)
    private int maxRetries = 3;

    @Min(100)
    @Max(60000)
    @Column(nullable = false)
    private long baseDelayMs = 1000L;

    @DecimalMin("1.0")
    @DecimalMax("5.0")
    @Column(nullable = false)
    private double backoffMultiplier = 2.0;

    @Min(500)
    @Max(300000)
    @Column(nullable = false)
    private long maxDelayMs = 16000L;

    @Column(nullable = false)
    private boolean defaultPolicy = false;

    public RetryPolicy() {
    }

    public RetryPolicy(String name, String description, int maxRetries, long baseDelayMs,
                       double backoffMultiplier, long maxDelayMs, boolean defaultPolicy) {
        this.id = UUID.randomUUID().toString();
        this.name = name;
        this.description = description;
        this.maxRetries = maxRetries;
        this.baseDelayMs = baseDelayMs;
        this.backoffMultiplier = backoffMultiplier;
        this.maxDelayMs = maxDelayMs;
        this.defaultPolicy = defaultPolicy;
    }

    @PrePersist
    public void ensureId() {
        if (this.id == null) {
            this.id = UUID.randomUUID().toString();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public int getMaxRetries() { return maxRetries; }
    public void setMaxRetries(int maxRetries) { this.maxRetries = maxRetries; }
    public long getBaseDelayMs() { return baseDelayMs; }
    public void setBaseDelayMs(long baseDelayMs) { this.baseDelayMs = baseDelayMs; }
    public double getBackoffMultiplier() { return backoffMultiplier; }
    public void setBackoffMultiplier(double backoffMultiplier) { this.backoffMultiplier = backoffMultiplier; }
    public long getMaxDelayMs() { return maxDelayMs; }
    public void setMaxDelayMs(long maxDelayMs) { this.maxDelayMs = maxDelayMs; }
    public boolean isDefaultPolicy() { return defaultPolicy; }
    public void setDefaultPolicy(boolean defaultPolicy) { this.defaultPolicy = defaultPolicy; }
}
