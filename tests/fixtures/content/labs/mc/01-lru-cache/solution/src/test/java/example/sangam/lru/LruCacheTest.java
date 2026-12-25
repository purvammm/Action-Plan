package example.sangam.lru;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class LruCacheTest {
    @Test
    void evictsTheLeastRecentlyUsedEntry() {
        Cache<String, Integer> cache = new LruCache<>(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.get("a");
        cache.put("c", 3);
        assertThat(cache.get("b")).isEmpty();
        assertThat(cache.get("a")).contains(1);
    }

    @Test
    void updatingAKeyKeepsTheSize() {
        Cache<String, Integer> cache = new LruCache<>(2);
        cache.put("a", 1);
        cache.put("a", 2);
        assertThat(cache.size()).isEqualTo(1);
        assertThat(cache.get("a")).contains(2);
    }

    @Test
    void missReturnsEmpty() {
        assertThat(new LruCache<String, Integer>(1).get("x")).isEmpty();
    }
}
