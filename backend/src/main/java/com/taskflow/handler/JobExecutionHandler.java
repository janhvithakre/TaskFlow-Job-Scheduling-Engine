package com.taskflow.handler;

import com.taskflow.model.Job;
import com.taskflow.model.JobType;

public interface JobExecutionHandler {
    JobType supportedType();

    /**
     * Executes a safe, deterministic synthetic workload.
     * Implementations must honor thread interruption for timeout and graceful shutdown.
     */
    String execute(Job job, int attemptNumber) throws Exception;
}
