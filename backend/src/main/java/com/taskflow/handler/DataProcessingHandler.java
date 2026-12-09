package com.taskflow.handler;

import com.taskflow.model.Job;
import com.taskflow.model.JobType;
import org.springframework.stereotype.Component;

@Component
public class DataProcessingHandler implements JobExecutionHandler {
    @Override
    public JobType supportedType() {
        return JobType.DATA_PROCESSING;
    }

    @Override
    public String execute(Job job, int attemptNumber) throws Exception {
        return JobHandlerRegistry.runDeterministicSyntheticWork(job, attemptNumber, 550L, "Synthetic Data Processing");
    }
}
