import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

/**
 * A cache stampede and two fixes. At the T20 final's innings break, 1,000 requests for the SangamEats menu
 * of one restaurant arrive together, just after its cache entry expired. The database is a stand-in with a
 * pool of 20 connections and 50 ms per read. Each request runs on its own virtual thread.
 */
public class Stampede {
    static final int REQUESTS = 1_000, POOL = 20;
    static final long DB_MS = 50;
    static final String KEY = "menu:42";

    /** Stand-in database: counts reads and the most that ran at once. */
    static final class Database {
        final Semaphore connections = new Semaphore(POOL);
        final AtomicInteger reads = new AtomicInteger(), running = new AtomicInteger(), peak = new AtomicInteger();

        String read(String key) throws InterruptedException {
            connections.acquire();                         // wait for a free connection, as with a real pool
            try {
                peak.accumulateAndGet(running.incrementAndGet(), Math::max);
                Thread.sleep(DB_MS);
                return key + " v" + reads.incrementAndGet();
            } finally {
                running.decrementAndGet();
                connections.release();
            }
        }
    }

    record Entry(String value, long expiresAtNanos) {
        boolean fresh() { return System.nanoTime() < expiresAtNanos; }
    }

    interface Cache { String get(String key) throws Exception; }

    /** 1. Plain cache-aside: every request that misses reads the database. */
    static Cache plain(Database db, Map<String, Entry> store) {
        return key -> {
            Entry e = store.get(key);
            if (e != null && e.fresh()) return e.value();
            String v = db.read(key);
            store.put(key, new Entry(v, System.nanoTime() + 300_000_000_000L));
            return v;
        };
    }

    /** 2. Single-flight: concurrent misses for one key share one database read. */
    static Cache singleFlight(Database db, Map<String, Entry> store) {
        ConcurrentHashMap<String, CompletableFuture<String>> loading = new ConcurrentHashMap<>();
        return key -> {
            Entry e = store.get(key);
            if (e != null && e.fresh()) return e.value();
            CompletableFuture<String> mine = new CompletableFuture<>();
            CompletableFuture<String> leader = loading.putIfAbsent(key, mine);
            if (leader != null) return leader.get();        // a load is running: wait for its result
            try {
                Entry again = store.get(key);               // it may have finished just before we got here
                String v = again != null && again.fresh() ? again.value() : db.read(key);
                store.put(key, new Entry(v, System.nanoTime() + 300_000_000_000L));
                mine.complete(v);
                return v;
            } catch (Exception ex) {
                mine.completeExceptionally(ex);             // waiters see the same failure
                throw ex;
            } finally {
                loading.remove(key, mine);
            }
        };
    }

    /** 3. Serve stale while one request refreshes in the background. */
    static Cache serveStale(Database db, Map<String, Entry> store) {
        Set<String> refreshing = ConcurrentHashMap.newKeySet();
        Cache firstLoad = singleFlight(db, store);
        return key -> {
            Entry e = store.get(key);
            if (e == null) return firstLoad.get(key);                // nothing to serve yet
            if (!e.fresh() && refreshing.add(key)) {                  // the first to notice starts one refresh
                Thread.ofVirtual().start(() -> {
                    try { store.put(key, new Entry(db.read(key), System.nanoTime() + 300_000_000_000L)); }
                    catch (InterruptedException ignored) { Thread.currentThread().interrupt(); }
                    finally { refreshing.remove(key); }
                });
            }
            return e.value();                                         // stale for at most one database read
        };
    }

    public static void main(String[] args) throws Exception {
        System.out.printf("%,d requests for %s arrive together, just after its entry expired%n", REQUESTS, KEY);
        System.out.printf("database stand-in: %d connections, %d ms a read; one virtual thread per request%n%n", POOL, DB_MS);
        System.out.printf("%-28s %9s %9s %8s %8s %8s%n", "strategy", "db reads", "db peak", "p50 ms", "p99 ms", "max ms");
        run("no protection", Stampede::plain);
        run("single-flight", Stampede::singleFlight);
        run("serve stale, one refresh", Stampede::serveStale);
    }

    static void run(String name, java.util.function.BiFunction<Database, Map<String, Entry>, Cache> strategy) throws Exception {
        Database db = new Database();
        Map<String, Entry> store = new ConcurrentHashMap<>();
        store.put(KEY, new Entry(KEY + " v0", System.nanoTime() - 1));   // cached earlier, expired just now
        Cache cache = strategy.apply(db, store);
        long[] latency = new long[REQUESTS];
        CountDownLatch start = new CountDownLatch(1);
        try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < REQUESTS; i++) {
                int n = i;
                pool.submit(() -> {
                    start.await();                          // release every request at the same moment
                    long t0 = System.nanoTime();
                    cache.get(KEY);
                    latency[n] = System.nanoTime() - t0;
                    return null;
                });
            }
            start.countDown();
        }                                                   // close() waits for every request
        Thread.sleep(DB_MS * 2);                            // let a background refresh finish
        Arrays.sort(latency);
        System.out.printf(Locale.ROOT, "%-28s %9d %9d %8.0f %8.0f %8.0f%n", name, db.reads.get(), db.peak.get(),
                latency[REQUESTS / 2] / 1e6, latency[REQUESTS * 99 / 100] / 1e6, latency[REQUESTS - 1] / 1e6);
    }
}
