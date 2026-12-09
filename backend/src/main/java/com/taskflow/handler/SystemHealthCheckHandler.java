package com.taskflow.handler;

import com.taskflow.model.Job;
import com.taskflow.model.JobType;
import org.springframework.stereotype.Component;

@Component
public class SystemHealthCheckHandler implements JobExecutionHandler {
    @Override
    public JobType supportedType() {
        return JobType.SYSTEM_HEALTH_CHECK;
    }

    @Override
    public String execute(Job job, int attemptNumber) throws Exception {
        return JobHandlerRegistry.runDeterministicSyntheticWork(job, attemptNumber, 200L, "System Health Diagnostic");
    }
}
