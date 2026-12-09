package com.taskflow.engine;

import com.taskflow.model.JobPriority;

import java.util.Objects;

/**
 * PriorityBlockingQueue element ordering jobs strictly by descending priority weight
 * (CRITICAL > HIGH > MEDIUM > LOW) and ascending sequenceNumber (FIFO) for equal priorities.
 */
public final class PrioritizedJobTask implements Comparable<PrioritizedJobTask> {

    private final String jobId;
    private final JobPriority priority;
    private final long sequenceNumber;

    public PrioritizedJobTask(String jobId, JobPriority priority, long sequenceNumber) {
        this.jobId = Objects.requireNonNull(jobId, "jobId must not be null");
        this.priority = Objects.requireNonNull(priority, "priority must not be null");
        this.sequenceNumber = sequenceNumber;
    }

    public String getJobId() { return jobId; }
    public JobPriority getPriority() { return priority; }
    public long getSequenceNumber() { return sequenceNumber; }

    @Override
    public int compareTo(PrioritizedJobTask other) {
        int priorityCompare = Integer.compare(other.priority.getWeight(), this.priority.getWeight());
        if (priorityCompare != 0) {
            return priorityCompare;
        }
        return Long.compare(this.sequenceNumber, other.sequenceNumber);
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof PrioritizedJobTask that)) return false;
        return sequenceNumber == that.sequenceNumber
            && jobId.equals(that.jobId)
            && priority == that.priority;
    }

    @Override
    public int hashCode() {
        return Objects.hash(jobId, priority, sequenceNumber);
    }
}
