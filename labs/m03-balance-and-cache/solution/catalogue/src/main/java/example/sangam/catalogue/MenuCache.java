package example.sangam.catalogue;

import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.DoubleSupplier;

/**
 * Menus through Valkey: cache-aside with a TTL plus jitter, delete after the database commit, and request
 * coalescing (single-flight), so concurrent misses for one menu in this process share one PostgreSQL read.
 * Lessons 3.4 (cache-aside, invalidation) and 3.5 (stampedes).
 */
public final class MenuCache {
    /** Five minutes, plus up to 10% so that menus cached together do not expire together (lesson 3.5). */
    public static final int TTL_SECONDS = 300;
    public static final double JITTER = 0.10;

    private final Menus menus;
    private final CacheStore store;
    private final DoubleSupplier random;
    /** Lab step 7: the loads in progress, one future per restaurant, which concurrent misses wait for. */
    private final ConcurrentHashMap<Integer, CompletableFuture<Optional<String>>> loading = new ConcurrentHashMap<>();

    /**
     * @param menus  the database (every load is counted as a database call)
     * @param store  the cache (Valkey); it never throws, a failure looks like a miss
     * @param random uniform numbers in [0, 1) for the TTL jitter (injected so tests can fix them)
     */
    public MenuCache(Menus menus, CacheStore store, DoubleSupplier random) {
        this.menus = menus;
        this.store = store;
        this.random = random;
    }

    /** The cache key of one restaurant's menu, as in lessons 3.4 and 3.5. */
    public static String key(int restaurantId) {
        return "menu:" + restaurantId;
    }

    /** The TTL for a menu cached now: 300 s plus up to 10% jitter, so between 300 and 330 s. */
    long ttlSeconds() {
        return TTL_SECONDS + Math.round(TTL_SECONDS * JITTER * random.getAsDouble());
    }

    /** The read path (lab steps 6 and 7). */
    public Optional<String> get(int restaurantId) {
        String key = key(restaurantId);
        String cached = store.get(key);                              // 1. the cache first
        if (cached != null) return Optional.of(cached);

        CompletableFuture<Optional<String>> mine = new CompletableFuture<>();
        CompletableFuture<Optional<String>> running = loading.putIfAbsent(restaurantId, mine);
        if (running != null) return await(running);                  // 2. a load is running: share its result

        try {                                                        // 3. this request loads, once for everyone
            String again = store.get(key);                           // it may have landed since our miss
            Optional<String> menu;
            if (again != null) {
                menu = Optional.of(again);
            } else {
                menu = menus.load(restaurantId);
                menu.ifPresent(m -> store.set(key, m, ttlSeconds())); // 4. cache it with a TTL before waking anyone
            }
            mine.complete(menu);
            return menu;
        } catch (RuntimeException e) {
            mine.completeExceptionally(e);                           // the waiters get the same failure
            throw e;
        } finally {
            loading.remove(restaurantId, mine);                      // the next miss starts a new load
        }
    }

    /** The write path calls this after the price change has committed in PostgreSQL (lab step 6). */
    public void invalidate(int restaurantId) {
        store.delete(key(restaurantId));
    }

    private static Optional<String> await(CompletableFuture<Optional<String>> load) {
        try {
            return load.join();
        } catch (CompletionException e) {
            if (e.getCause() instanceof RuntimeException r) throw r;
            throw e;
        }
    }
}
