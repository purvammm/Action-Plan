package example.sangam.lru;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

class ThreadSafeLruCacheTest {

    @Test
    void concurrentPutsAndGetsKeepTheCacheConsistent() throws Exception {
        int threads = 8;
        int perThread = 5_000;
        AtomicInteger evictions = new AtomicInteger();
        ThreadSafeLruCache<String, Integer> cache = new ThreadSafeLruCache<>(100, (k, v) -> evictions.incrementAndGet());
        CountDownLatch start = new CountDownLatch(1);
        List<Future<?>> futures = new ArrayList<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(threads)) {
            for (int t = 0; t < threads; t++) {
                int id = t;
                futures.add(pool.submit(() -> {
                    start.await();
                    for (int i = 0; i < perThread; i++) {
                        cache.put("t" + id + "-" + i, i);           // every key is new: one insert each
                        cache.get("t" + id + "-" + (i / 2));        // reads reorder the list concurrently
                    }
                    return null;
                }));
            }
            start.countDown();
            for (Future<?> f : futures) {
                f.get();
            }
        }
        // Every insert either is still cached or was evicted exactly once: nothing lost, nothing counted twice.
        assertThat(cache.size() + evictions.get()).isEqualTo(threads * perThread);
        assertThat(cache.size()).isEqualTo(100);
        assertThat(cache.keysByRecency()).hasSize(100).doesNotHaveDuplicates();
    }

    @Test
    void behavesLikeTheSingleThreadedCache() {
        ThreadSafeLruCache<String, Integer> safe = new ThreadSafeLruCache<>(4);
        LruCache<String, Integer> plain = new LruCache<>(4);
        for (LruModelDump.Op op : LruModelDump.operations(11, 1000, 10, 0.5, true)) {
            if (op.get()) {
                assertThat(safe.get(op.key())).isEqualTo(plain.get(op.key()));
            } else {
                safe.put(op.key(), 1);
                plain.put(op.key(), 1);
            }
        }
        assertThat(safe.keysByRecency()).isEqualTo(plain.keysByRecency());
        assertThat(safe.capacity()).isEqualTo(4);
    }
}
