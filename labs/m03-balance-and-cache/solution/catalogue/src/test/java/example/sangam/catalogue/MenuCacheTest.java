package example.sangam.catalogue;

import example.sangam.catalogue.Fakes.FakeMenus;
import example.sangam.catalogue.Fakes.MapStore;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Lab steps 6 (cache-aside) and 7 (request coalescing). These tests fail until MenuCache is finished. */
class MenuCacheTest {
    final FakeMenus menus = new FakeMenus();
    final MapStore store = new MapStore();
    final MenuCache cache = new MenuCache(menus, store, () -> 0.5);

    @Test
    @DisplayName("step 6: a miss reads PostgreSQL once and caches the menu under menu:{id}")
    void missLoadsOnceAndCaches() {
        Optional<String> first = cache.get(42);
        Optional<String> second = cache.get(42);

        assertThat(first).as("the menu of restaurant 42").contains(FakeMenus.menu(42, 1));
        assertThat(second).contains(FakeMenus.menu(42, 1));
        assertThat(menus.loads.get()).as("database reads for two reads of menu:42 (the second must be a cache hit)").isEqualTo(1);
        assertThat(store.values).as("what is in the cache").containsEntry("menu:42", FakeMenus.menu(42, 1));
    }

    @Test
    @DisplayName("step 6: a hit is answered from the cache without touching PostgreSQL")
    void hitSkipsTheDatabase() {
        store.values.put("menu:7", "{\"restaurant\":7,\"version\":9}");

        assertThat(cache.get(7)).contains("{\"restaurant\":7,\"version\":9}");
        assertThat(menus.loads.get()).as("database reads for a cached menu").isZero();
    }

    @Test
    @DisplayName("step 6: menus are cached with a TTL of 300 s plus up to 10% jitter")
    void ttlWithJitter() {
        MenuCache lowest = new MenuCache(menus, store, () -> 0.0);
        MenuCache highest = new MenuCache(menus, store, () -> 0.999_999);

        lowest.get(1);
        cache.get(2);
        highest.get(3);

        assertThat(store.ttls).as("TTL in seconds per key: SET key value EX ttl")
                .containsEntry("menu:1", 300L).containsEntry("menu:2", 315L).containsEntry("menu:3", 330L);
    }

    @Test
    @DisplayName("step 6: after a menu expires, the next read loads it again")
    void expiredMenuLoadsAgain() {
        cache.get(5);
        store.expire("menu:5");

        assertThat(cache.get(5)).isPresent();
        assertThat(menus.loads.get()).as("database reads: the first read, then one after the expiry").isEqualTo(2);
    }

    @Test
    @DisplayName("step 6: invalidate deletes the cached menu, so the next read sees the committed change")
    void invalidateDeletesTheKey() {
        cache.get(42);
        menus.changePrice(42, 1, 12_900);              // committed in the database: version 2
        cache.invalidate(42);

        assertThat(store.values).as("menu:42 must be gone from the cache after invalidate(42)").doesNotContainKey("menu:42");
        assertThat(cache.get(42)).as("the next read").contains(FakeMenus.menu(42, 2));
    }

    @Test
    @DisplayName("a restaurant that does not exist is not cached")
    void missingMenuIsNotCached() {
        assertThat(cache.get(999)).isEmpty();
        assertThat(store.values).isEmpty();
    }

    @Test
    @DisplayName("step 7: 50 simultaneous misses for one menu share a single PostgreSQL read")
    void concurrentMissesShareOneLoad() throws Exception {
        menus.hold = new CountDownLatch(1);
        List<Future<Optional<String>>> results = new ArrayList<>();
        try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 50; i++) results.add(pool.submit(() -> cache.get(42)));
            waitUntil(() -> menus.entered.get() >= 1);
            Thread.sleep(200);                          // the other 49 requests arrive while the first load runs
            menus.hold.countDown();
            for (Future<Optional<String>> f : results) {
                assertThat(f.get(10, TimeUnit.SECONDS)).contains(FakeMenus.menu(42, 1));
            }
        }
        assertThat(menus.loads.get())
                .as("database reads for 50 simultaneous misses of menu:42: with single-flight the first miss loads "
                        + "and the other 49 wait for its result")
                .isEqualTo(1);
    }

    @Test
    @DisplayName("step 7: a failed load reaches the requests that waited for it and is not remembered")
    void failedLoadIsSharedButNotKept() throws Exception {
        menus.hold = new CountDownLatch(1);
        menus.failNext = new IllegalStateException("PostgreSQL is restarting");
        List<Future<Optional<String>>> results = new ArrayList<>();
        try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 10; i++) results.add(pool.submit(() -> cache.get(8)));
            waitUntil(() -> menus.entered.get() >= 1);
            Thread.sleep(200);
            menus.hold.countDown();
            for (Future<Optional<String>> f : results) {
                assertThatThrownBy(() -> f.get(10, TimeUnit.SECONDS)).hasRootCauseMessage("PostgreSQL is restarting");
            }
        }
        menus.hold = null;
        assertThat(cache.get(8)).as("the next read after the failure loads again").contains(FakeMenus.menu(8, 1));
        assertThat(menus.loads.get()).as("database reads: the failed one, then the retry").isEqualTo(2);
    }

    static void waitUntil(java.util.function.BooleanSupplier condition) throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        while (!condition.getAsBoolean()) {
            if (System.nanoTime() > deadline) throw new AssertionError("nothing reached the database within 5 s");
            Thread.sleep(5);
        }
    }
}
