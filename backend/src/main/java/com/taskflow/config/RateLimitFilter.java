package com.taskflow.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/**
 * In-memory fixed-window per-IP request rate limiter protecting public API endpoints
 * from unrestricted job creation or abusive traffic spikes.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final TaskFlowProperties properties;
    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();
    private final AtomicLong lastCleanupMinute = new AtomicLong(-1L);

    public RateLimitFilter(TaskFlowProperties properties) {
        this.properties = properties;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return !path.startsWith("/api/") || path.equals("/api/health");
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        String clientIp = request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
        long currentMinute = Instant.now().getEpochSecond() / 60;
        long previousCleanup = lastCleanupMinute.get();
        if (previousCleanup != currentMinute && lastCleanupMinute.compareAndSet(previousCleanup, currentMinute)) {
            counters.entrySet().removeIf(entry -> entry.getValue().windowMinute < currentMinute - 1);
        }

        WindowCounter counter = counters.compute(clientIp, (key, existing) -> {
            if (existing == null || existing.windowMinute != currentMinute) {
                return new WindowCounter(currentMinute);
            }
            return existing;
        });

        int count = counter.requests.incrementAndGet();
        if (count > properties.getRateLimitPerMinute()) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write("""
                {"status":429,"error":"RATE_LIMIT_EXCEEDED","message":"Request rate limit exceeded. Please retry in a minute."}
                """);
            return;
        }

        filterChain.doFilter(request, response);
    }

    private static final class WindowCounter {
        final long windowMinute;
        final AtomicInteger requests = new AtomicInteger(0);

        WindowCounter(long windowMinute) {
            this.windowMinute = windowMinute;
        }
    }
}
