package com.taskflow.engine;

import com.taskflow.model.JobPriority;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.PriorityBlockingQueue;

import static org.assertj.core.api.Assertions.assertThat;

class PrioritizedJobTaskTest {

    @Test
    void ordersTasksStrictlyByDescendingPriority() {
        PriorityBlockingQueue<PrioritizedJobTask> queue = new PriorityBlockingQueue<>();
        queue.offer(new PrioritizedJobTask("low-1", JobPriority.LOW, 1L));
        queue.offer(new PrioritizedJobTask("med-1", JobPriority.MEDIUM, 2L));
        queue.offer(new PrioritizedJobTask("crit-1", JobPriority.CRITICAL, 3L));
        queue.offer(new PrioritizedJobTask("high-1", JobPriority.HIGH, 4L));

        List<String> drained = new ArrayList<>();
        while (!queue.isEmpty()) {
            drained.add(queue.poll().getJobId());
        }

        assertThat(drained).containsExactly("crit-1", "high-1", "med-1", "low-1");
    }

    @Test
    void preservesStrictFifoOrderingForEqualPriorities() {
        PriorityBlockingQueue<PrioritizedJobTask> queue = new PriorityBlockingQueue<>();
        queue.offer(new PrioritizedJobTask("high-3", JobPriority.HIGH, 30L));
        queue.offer(new PrioritizedJobTask("high-1", JobPriority.HIGH, 10L));
        queue.offer(new PrioritizedJobTask("high-2", JobPriority.HIGH, 20L));
        queue.offer(new PrioritizedJobTask("crit-2", JobPriority.CRITICAL, 50L));
        queue.offer(new PrioritizedJobTask("crit-1", JobPriority.CRITICAL, 40L));

        List<String> drained = new ArrayList<>();
        while (!queue.isEmpty()) {
            drained.add(queue.poll().getJobId());
        }

        assertThat(drained).containsExactly("crit-1", "crit-2", "high-1", "high-2", "high-3");
    }
}
