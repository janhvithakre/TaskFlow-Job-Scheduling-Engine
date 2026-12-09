package com.taskflow.handler;

import com.taskflow.model.Job;
import com.taskflow.model.JobType;
import org.springframework.stereotype.Component;

@Component
public class FileValidationHandler implements JobExecutionHandler {
    @Override
    public JobType supportedType() {
        return JobType.FILE_VALIDATION;
    }

    @Override
    public String execute(Job job, int attemptNumber) throws Exception {
        return JobHandlerRegistry.runDeterministicSyntheticWork(job, attemptNumber, 320L, "Synthetic File Validation");
    }
}
