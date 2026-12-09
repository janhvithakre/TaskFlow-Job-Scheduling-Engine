package com.taskflow.handler;

import com.taskflow.model.Job;
import com.taskflow.model.JobType;
import org.springframework.stereotype.Component;

@Component
public class NotificationSimulationHandler implements JobExecutionHandler {
    @Override
    public JobType supportedType() {
        return JobType.NOTIFICATION_SIMULATION;
    }

    @Override
    public String execute(Job job, int attemptNumber) throws Exception {
        return JobHandlerRegistry.runDeterministicSyntheticWork(job, attemptNumber, 280L, "Synthetic Notification Dispatch");
    }
}
