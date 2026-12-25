package example.sangam.catalogue;

import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.DoubleSupplier;

/**
 * Menus through Valkey. In the starter every read goes straight to PostgreSQL and nothing is cached; lab steps 6
 * and 7 turn this class into cache-aside with request coalescing (lessons 3.4 and 3.5). MenuCacheTest checks both
 * steps: {@code sh mvnw -q -B test}.
 */
public final class MenuCache {
    /** Five minutes, plus up to 10% so that menus cached together do not expire together (lesson 3.5). */
    public static final int TTL_SECONDS = 300;
    public static final double JITTER = 0.10;

    private final Menus menus;
    private final CacheStore store;
    private final DoubleSupplier random;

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

    /**
     * The read path.
     *
     * <p>Lab step 6, cache-aside: look up {@code key(restaurantId)} in the store and return a hit. On a miss, load
     * the menu from the database, store it with {@code store.set(key, menu, ttlSeconds())} when it exists (a
     * restaurant that does not exist is not cached), and return it.
     *
     * <p>Lab step 7, request coalescing (single-flight): when many requests miss the same menu at once, only the
     * first may load it; the others wait for its result. Keep one {@code CompletableFuture<Optional<String>>} per
     * restaurant in a {@code ConcurrentHashMap}: {@code putIfAbsent} decides who loads. The loader completes the
     * future with the menu, or with the exception if the load fails, and removes it in a {@code finally} block so
     * the next miss starts afresh. A waiter calls {@code join()} on the future it found (unwrap the
     * {@code CompletionException} to rethrow the cause). Before loading, read the cache once more: another load
     * may have finished between your miss and your {@code putIfAbsent}.
     */
    public Optional<String> get(int restaurantId) {
        return menus.load(restaurantId);
    }

    /**
     * The write path calls this after a price change has committed in PostgreSQL.
     *
     * <p>Lab step 6: delete {@code key(restaurantId)} from the store, so that the next read loads the new price.
     */
    public void invalidate(int restaurantId) {
        // Lab step 6: delete the cached menu.
    }
}
