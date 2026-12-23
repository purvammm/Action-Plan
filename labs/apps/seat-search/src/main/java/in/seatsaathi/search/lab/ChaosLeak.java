package in.seatsaathi.search.lab;

import java.lang.foreign.Arena;
import java.lang.foreign.MemorySegment;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.annotation.PreDestroy;

/**
 * Lab switch {@code SS_CHAOS_LEAK_MB_PER_MIN} (default 0, off): once the service is ready, leak
 * memory at a steady rate, for out-of-memory labs. {@code SS_CHAOS_LEAK_KIND} picks what leaks:
 * <ul>
 *   <li>{@code native} (default): memory outside the Java heap. The heap stays healthy while the
 *       container's memory grows until the kernel's OOM killer ends it: exit code 137, OOMKilled.</li>
 *   <li>{@code heap}: byte arrays on the Java heap, ending in {@code java.lang.OutOfMemoryError};
 *       with the image's {@code -XX:+ExitOnOutOfMemoryError} the JVM then exits with code 3.</li>
 * </ul>
 * The {@code ss_chaos_leaked_bytes} metric shows how much has leaked.
 */
@Component
class ChaosLeak {

    private static final Logger log = LoggerFactory.getLogger(ChaosLeak.class);
    private static final int TICKS_PER_MINUTE = 10;
    private static final long MIB = 1024 * 1024;

    private final double mbPerMinute;
    private final String kind;
    private final AtomicLong leakedBytes = new AtomicLong();
    private final List<byte[]> retainedHeap = new ArrayList<>(); // keeps heap leaks reachable
    private ScheduledExecutorService executor;
    private long ticks;

    ChaosLeak(@Value("${SS_CHAOS_LEAK_MB_PER_MIN:0}") String mbPerMinute,
            @Value("${SS_CHAOS_LEAK_KIND:native}") String kind, MeterRegistry meters) {
        this.mbPerMinute = mbPerMinute.isBlank() ? 0 : Double.parseDouble(mbPerMinute.trim());
        this.kind = kind.trim().toLowerCase(Locale.ROOT);
        if (this.mbPerMinute < 0) {
            throw new IllegalArgumentException("SS_CHAOS_LEAK_MB_PER_MIN must be 0 or more, not " + mbPerMinute);
        }
        if (!this.kind.equals("native") && !this.kind.equals("heap")) {
            throw new IllegalArgumentException("SS_CHAOS_LEAK_KIND must be 'native' or 'heap', not '" + kind + "'");
        }
        Gauge.builder("ss.chaos.leaked", leakedBytes, AtomicLong::get)
                .baseUnit("bytes")
                .description("Memory leaked on purpose by the SS_CHAOS_LEAK_MB_PER_MIN lab switch")
                .tag("kind", this.kind)
                .register(meters);
    }

    @EventListener(ApplicationReadyEvent.class)
    void start() {
        if (mbPerMinute == 0) {
            return;
        }
        log.warn("Lab switch SS_CHAOS_LEAK_MB_PER_MIN={}: leaking {} memory from now on", mbPerMinute, kind);
        executor = Executors.newSingleThreadScheduledExecutor(
                Thread.ofPlatform().name("chaos-leak").daemon().factory());
        long periodMs = 60_000 / TICKS_PER_MINUTE;
        executor.scheduleAtFixedRate(this::leakOnce, periodMs, periodMs, TimeUnit.MILLISECONDS);
    }

    void leakOnce() {
        long bytes = (long) (mbPerMinute * MIB / TICKS_PER_MINUTE);
        if (bytes <= 0) {
            return;
        }
        if (kind.equals("native")) {
            // The global arena is never freed. fill() touches every page, so the memory really
            // counts against the container's limit instead of being only reserved.
            MemorySegment leaked = Arena.global().allocate(bytes);
            leaked.fill((byte) 1);
        } else {
            byte[] leaked = new byte[Math.toIntExact(bytes)];
            Arrays.fill(leaked, (byte) 1);
            retainedHeap.add(leaked);
        }
        long total = leakedBytes.addAndGet(bytes);
        if (++ticks % TICKS_PER_MINUTE == 0) {
            log.warn("Lab switch SS_CHAOS_LEAK_MB_PER_MIN: {} MiB of {} memory leaked so far", total / MIB, kind);
        }
    }

    long leakedBytes() {
        return leakedBytes.get();
    }

    @PreDestroy
    void stop() {
        if (executor != null) {
            executor.shutdownNow();
        }
    }
}
