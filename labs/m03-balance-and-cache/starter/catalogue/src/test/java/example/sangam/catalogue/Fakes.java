package example.sangam.catalogue;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/** Stand-ins for PostgreSQL and Valkey, so the cache can be tested without either. */
final class Fakes {
    private Fakes() {
    }

    /** Menus 1 to 100 exist; each change bumps its version. Loads are counted and can be held or made to fail. */
    static final class FakeMenus implements Menus {
        final AtomicInteger loads = new AtomicInteger();
        final AtomicInteger entered = new AtomicInteger();
        final Map<Integer, Long> versions = new ConcurrentHashMap<>();
        volatile CountDownLatch hold;                        // when set, loads wait for it
        volatile RuntimeException failNext;

        @Override
        public Optional<String> load(int restaurantId) {
            entered.incrementAndGet();
            CountDownLatch h = hold;
            if (h != null) {
                try {
                    if (!h.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("the test never released the load");
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    throw new IllegalStateException(e);
                }
            }
            loads.incrementAndGet();
            RuntimeException f = failNext;
            if (f != null) {
                failNext = null;
                throw f;
            }
            if (restaurantId < 1 || restaurantId > 100) return Optional.empty();
            return Optional.of(menu(restaurantId, versions.getOrDefault(restaurantId, 1L)));
        }

        @Override
        public long changePrice(int restaurantId, int itemId, long pricePaise) {
            if (restaurantId < 1 || restaurantId > 100) return -1;
            return versions.merge(restaurantId, 2L, (old, two) -> old + 1);
        }

        static String menu(int id, long version) {
            return "{\"restaurant\":" + id + ",\"version\":" + version + ",\"items\":[]}";
        }
    }

    /** A map with TTLs recorded but not enforced; expire(key) plays the part of time passing. */
    static final class MapStore implements CacheStore {
        final Map<String, String> values = new ConcurrentHashMap<>();
        final Map<String, Long> ttls = new ConcurrentHashMap<>();
        final AtomicInteger gets = new AtomicInteger();
        final AtomicInteger sets = new AtomicInteger();
        final AtomicInteger deletes = new AtomicInteger();

        @Override
        public String get(String key) {
            gets.incrementAndGet();
            return values.get(key);
        }

        @Override
        public void set(String key, String value, long ttlSeconds) {
            sets.incrementAndGet();
            values.put(key, value);
            ttls.put(key, ttlSeconds);
        }

        @Override
        public void delete(String key) {
            deletes.incrementAndGet();
            values.remove(key);
            ttls.remove(key);
        }

        void expire(String key) {
            values.remove(key);
        }
    }
}
