package com.taskflow.benchmark;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;

/**
 * Standalone reproducible benchmark comparing sequential (1 worker) vs concurrent (bounded pool)
 * execution of identical deterministic synthetic workloads on the local JVM.
 *
 * Run with:
 *   cd backend && mvn test-compile exec:java -Dexec.mainClass="com.taskflow.benchmark.ConcurrencyBenchmarkRunner"
 */
public class ConcurrencyBenchmarkRunner {

    private static final int JOB_COUNT = 24;
    private static final int CONCURRENT_WORKERS = 4;
    private static final long BASE_WORKLOAD_MS = 100L;

    public static void main(String[] args) throws Exception {
        System.out.println("=== TaskFlow Reproducible Concurrency Benchmark ===");
        System.out.printf("JVM: %s (%s) | OS: %s | Available Processors: %d%n",
            System.getProperty("java.version"),
            System.getProperty("java.vm.name"),
            System.getProperty("os.name"),
            Runtime.getRuntime().availableProcessors());
        System.out.printf("Workload: %d deterministic synthetic tasks (base %d ms + SHA-256 hashing)%n%n",
            JOB_COUNT, BASE_WORKLOAD_MS);

        // Warm-up JIT compiler
        runSyntheticTask(0);

        BenchmarkMetrics sequential = runPhase(1);
        BenchmarkMetrics concurrent = runPhase(CONCURRENT_WORKERS);

        double speedup = (double) sequential.totalWallMs() / Math.max(1L, concurrent.totalWallMs());

        System.out.println("Mode         | Total Time | Throughput  | Avg Task Dur | Worker Utilisation");
        System.out.println("-------------|------------|-------------|--------------|-------------------");
        System.out.printf("Sequential   | %7d ms | %6.2f j/s  | %9d ms | %5.1f%%%n",
            sequential.totalWallMs(), sequential.throughput(), sequential.avgTaskMs(), sequential.utilisationPct());
        System.out.printf("Concurrent-%d | %7d ms | %6.2f j/s  | %9d ms | %5.1f%%%n",
            CONCURRENT_WORKERS, concurrent.totalWallMs(), concurrent.throughput(),
            concurrent.avgTaskMs(), concurrent.utilisationPct());
        System.out.printf("%nMeasured wall-clock speedup factor: %.2fx%n", speedup);
    }

    private static BenchmarkMetrics runPhase(int workers) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(workers);
        List<Callable<Long>> tasks = new ArrayList<>();
        for (int i = 0; i < JOB_COUNT; i++) {
            final int idx = i;
            tasks.add(() -> runSyntheticTask(idx));
        }

        long wallStart = System.nanoTime();
        List<Future<Long>> futures = pool.invokeAll(tasks);
        long wallMs = Math.max(1L, TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - wallStart));

        long totalBusyMs = 0L;
        for (Future<Long> f : futures) {
            totalBusyMs += f.get();
        }
        pool.shutdown();
        pool.awaitTermination(10, TimeUnit.SECONDS);

        double throughput = (JOB_COUNT * 1000.0) / wallMs;
        long avgTaskMs = Math.round((double) totalBusyMs / JOB_COUNT);
        double utilisation = Math.min(100.0, (totalBusyMs * 100.0) / (wallMs * workers));
        return new BenchmarkMetrics(wallMs, throughput, avgTaskMs, utilisation);
    }

    private static long runSyntheticTask(int index) throws Exception {
        long start = System.nanoTime();
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] data = ("benchmark-partition-" + index).getBytes(StandardCharsets.UTF_8);
        for (int i = 0; i < 128; i++) {
            data = digest.digest(data);
        }
        Thread.sleep(BASE_WORKLOAD_MS + (index % 4) * 10L);
        return Math.max(1L, TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start));
    }

    private record BenchmarkMetrics(long totalWallMs, double throughput, long avgTaskMs, double utilisationPct) {}
}
