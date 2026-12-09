package com.taskflow.handler;

import com.taskflow.model.Job;
import com.taskflow.model.JobType;
import org.springframework.stereotype.Component;

@Component
public class ReportGenerationHandler implements JobExecutionHandler {
    @Override
    public JobType supportedType() {
        return JobType.REPORT_GENERATION;
    }

    @Override
    public String execute(Job job, int attemptNumber) throws Exception {
        return JobHandlerRegistry.runDeterministicSyntheticWork(job, attemptNumber, 450L, "Synthetic Report Generation");
    }
}
