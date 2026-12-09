package com.taskflow.handler;

import com.taskflow.model.Job;
import com.taskflow.model.JobType;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.EnumMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

@Component
public class JobHandlerRegistry {

    private final Map<JobType, JobExecutionHandler> handlers = new EnumMap<>(JobType.class);

    public JobHandlerRegistry(List<JobExecutionHandler> discoveredHandlers) {
        for (JobExecutionHandler handler : discoveredHandlers) {
            handlers.put(handler.supportedType(), handler);
        }
    }

    public JobExecutionHandler getHandler(JobType type) {
        JobExecutionHandler handler = handlers.get(type);
        if (handler == null) {
            throw new IllegalArgumentException("Unsupported job type: " + type);
        }
        return handler;
    }

    /**
     * Deterministic helper shared by predefined synthetic handlers: performs bounded CPU work
     * plus an interruptible wait representing realistic I/O without calling external services.
     */
    public static String runDeterministicSyntheticWork(Job job, int attemptNumber, long sleepMs, String label)
        throws Exception {
        if (job.getSimulatedFailAttempts() >= attemptNumber) {
            Thread.sleep(Math.min(sleepMs, 350L));
            throw new IllegalStateException(
                "TransientGatewayException: Controlled synthetic failure on attempt " + attemptNumber
            );
        }

        // Perform real deterministic SHA-256 digest computation
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] hash = (job.getId() + ":" + attemptNumber).getBytes(StandardCharsets.UTF_8);
        for (int i = 0; i < 64; i++) {
            hash = digest.digest(hash);
        }
        Thread.sleep(sleepMs);
        String checksum = HexFormat.of().formatHex(hash).substring(0, 12);
        return label + " completed cleanly (checksum=" + checksum + ", attempt=" + attemptNumber + ")";
    }
}
