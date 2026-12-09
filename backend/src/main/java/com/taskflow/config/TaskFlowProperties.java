package com.taskflow.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

@ConfigurationProperties(prefix = "taskflow")
@Validated
public class TaskFlowProperties {

    @Min(1)
    @Max(64)
    private int workerPoolSize = 4;
    @Min(1)
    @Max(10000)
    private int maxActiveJobs = 250;
    @Min(1)
    @Max(100000)
    private int rateLimitPerMinute = 120;
    @Min(100)
    @Max(60000)
    private long schedulerPollIntervalMs = 500;
    @Min(1)
    @Max(120)
    private int shutdownAwaitSeconds = 15;
    private String corsAllowedOrigins = "http://localhost:3000,http://localhost:5173";

    public int getWorkerPoolSize() { return workerPoolSize; }
    public void setWorkerPoolSize(int workerPoolSize) { this.workerPoolSize = workerPoolSize; }
    public int getMaxActiveJobs() { return maxActiveJobs; }
    public void setMaxActiveJobs(int maxActiveJobs) { this.maxActiveJobs = maxActiveJobs; }
    public int getRateLimitPerMinute() { return rateLimitPerMinute; }
    public void setRateLimitPerMinute(int rateLimitPerMinute) { this.rateLimitPerMinute = rateLimitPerMinute; }
    public long getSchedulerPollIntervalMs() { return schedulerPollIntervalMs; }
    public void setSchedulerPollIntervalMs(long schedulerPollIntervalMs) { this.schedulerPollIntervalMs = schedulerPollIntervalMs; }
    public int getShutdownAwaitSeconds() { return shutdownAwaitSeconds; }
    public void setShutdownAwaitSeconds(int shutdownAwaitSeconds) { this.shutdownAwaitSeconds = shutdownAwaitSeconds; }
    public String getCorsAllowedOrigins() { return corsAllowedOrigins; }
    public void setCorsAllowedOrigins(String corsAllowedOrigins) { this.corsAllowedOrigins = corsAllowedOrigins; }
}
