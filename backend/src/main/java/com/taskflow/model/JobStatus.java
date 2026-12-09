package com.taskflow.model;

public enum JobStatus {
    SCHEDULED,
    QUEUED,
    RUNNING,
    RETRYING,
    COMPLETED,
    FAILED,
    CANCELLED;

    public boolean canCancel() {
        return this == SCHEDULED || this == QUEUED || this == RETRYING;
    }

    public boolean canManualRetry() {
        return this == FAILED || this == CANCELLED;
    }
}
