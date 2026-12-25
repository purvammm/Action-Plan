package example.sangam.loadtest;

import example.sangam.catalogue.Json;

import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.locks.LockSupport;
import java.util.function.IntFunction;

/** The load generator: an open loop at a fixed rate, and a burst of simultaneous requests. */
final class Load {
    private Load() {
    }

    /**
     * Sends requests at a fixed rate from {@code startNanos} (a System.nanoTime value) for the given duration,
     * each on its own virtual thread, whatever the earlier responses do. Latency counts from the moment each
     * request was due, so a stalled server cannot hide its queue from the numbers (no coordinated omission).
     *
     * @param url builds the URL of request i; it is called in order on one thread, so seeded ids stay reproducible
     */
    static List<Sample> openLoop(Http http, IntFunction<String> url, double perSecond, Duration duration, long startNanos) {
        int n = (int) Math.round(perSecond * duration.toNanos() / 1e9);
        long interval = Math.round(1e9 / perSecond);
        Sample[] out = new Sample[n];
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < n; i++) {
                long due = startNanos + i * interval;
                String u = url.apply(i);
                sleepUntil(due);
                int index = i;
                pool.submit(() -> {
                    Http.Response r = http.get(u);
                    long done = System.nanoTime();
                    out[index] = new Sample(due - startNanos, done - due, r.status(), r.instance(),
                            r.ok() ? Json.number(r.body(), "version").orElse(-1) : -1);
                });
            }
        }                                                            // close() waits for the last responses
        return Arrays.asList(out);
    }

    /** Opens {@code n} requests at the same moment (a latch releases them together) and waits for all of them. */
    static List<Sample> burst(Http http, String url, int n) {
        Sample[] out = new Sample[n];
        CountDownLatch go = new CountDownLatch(1);
        long[] release = new long[1];
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < n; i++) {
                int index = i;
                pool.submit(() -> {
                    go.await();
                    Http.Response r = http.get(url);
                    long done = System.nanoTime();
                    out[index] = new Sample(0, done - release[0], r.status(), r.instance(),
                            r.ok() ? Json.number(r.body(), "version").orElse(-1) : -1);
                    return null;
                });
            }
            sleepUntil(System.nanoTime() + 200_000_000L);            // let every thread reach the latch
            release[0] = System.nanoTime();
            go.countDown();
        }
        return Arrays.asList(out);
    }

    static void sleepUntil(long nanoTime) {
        long left;
        while ((left = nanoTime - System.nanoTime()) > 0) LockSupport.parkNanos(left);
    }
}
