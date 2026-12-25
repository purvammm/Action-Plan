package example.sangam.lru;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class LruCacheTest {

    @Test
    void evictsTheLeastRecentlyUsedEntry() {
        List<String> evicted = new ArrayList<>();
        LruCache<String, Integer> cache = new LruCache<>(2, (k, v) -> evicted.add(k));
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("c", 3);
        assertThat(evicted).containsExactly("a");
        assertThat(cache.get("a")).isEmpty();
        assertThat(cache.keysByRecency()).containsExactly("c", "b");
    }

    @Test
    void getMakesAnEntryTheMostRecent() {
        LruCache<String, Integer> cache = new LruCache<>(2);
        cache.put("a", 1);
        cache.put("b", 2);
        assertThat(cache.get("a")).contains(1);
        cache.put("c", 3);   // b is now the least recent
        assertThat(cache.get("b")).isEmpty();
        assertThat(cache.get("a")).contains(1);
        assertThat(cache.get("c")).contains(3);
    }

    @Test
    void puttingAnExistingKeyReplacesTheValueWithoutEvicting() {
        List<String> evicted = new ArrayList<>();
        LruCache<String, Integer> cache = new LruCache<>(2, (k, v) -> evicted.add(k));
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("a", 10);
        assertThat(cache.size()).isEqualTo(2);
        assertThat(evicted).isEmpty();
        assertThat(cache.keysByRecency()).containsExactly("a", "b");
        cache.put("c", 3);
        assertThat(evicted).containsExactly("b");
        assertThat(cache.get("a")).contains(10);
    }

    @Test
    void aMissReturnsEmptyAndChangesNothing() {
        LruCache<String, Integer> cache = new LruCache<>(3);
        cache.put("a", 1);
        assertThat(cache.get("zzz")).isEqualTo(Optional.empty());
        assertThat(cache.keysByRecency()).containsExactly("a");
    }

    @Test
    void capacityOneKeepsOnlyTheLastPut() {
        LruCache<String, Integer> cache = new LruCache<>(1);
        cache.put("a", 1);
        cache.put("b", 2);
        assertThat(cache.get("a")).isEmpty();
        assertThat(cache.get("b")).contains(2);
        assertThat(cache.size()).isEqualTo(1);
        assertThat(cache.capacity()).isEqualTo(1);
    }

    @Test
    void behavesLikeAnAccessOrderedLinkedHashMap() {
        // The JDK's LinkedHashMap with access order and removeEldestEntry is a slower but trusted LRU.
        for (int seed = 1; seed <= 20; seed++) {
            int capacity = 1 + seed % 7;
            List<String> ours = new ArrayList<>();
            List<String> theirs = new ArrayList<>();
            LruCache<String, Integer> cache = new LruCache<>(capacity, (k, v) -> ours.add(k));
            Map<String, Integer> reference = new LinkedHashMap<>(16, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<String, Integer> eldest) {
                    if (size() > capacity) {
                        theirs.add(eldest.getKey());
                        return true;
                    }
                    return false;
                }
            };
            int i = 0;
            for (LruModelDump.Op op : LruModelDump.operations(seed, 3000, 12, 0.5, seed % 2 == 0)) {
                if (op.get()) {
                    assertThat(cache.get(op.key())).isEqualTo(Optional.ofNullable(reference.get(op.key())));
                } else {
                    cache.put(op.key(), i);
                    reference.put(op.key(), i);
                }
                i++;
            }
            assertThat(ours).isEqualTo(theirs);
            assertThat(cache.keysByRecency()).containsExactlyElementsOf(new ArrayList<>(reference.keySet()).reversed());
        }
    }

    @Test
    void sizeNeverExceedsTheCapacity() {
        LruCache<String, Integer> cache = new LruCache<>(5);
        for (LruModelDump.Op op : LruModelDump.operations(3, 2000, 40, 0.3, false)) {
            if (!op.get()) {
                cache.put(op.key(), 1);
            }
            assertThat(cache.size()).isLessThanOrEqualTo(5);
            assertThat(cache.keysByRecency()).hasSize(cache.size()).doesNotHaveDuplicates();
        }
    }

    @Test
    void rejectsBadArguments() {
        assertThatThrownBy(() -> new LruCache<String, String>(0)).isInstanceOf(IllegalArgumentException.class);
        LruCache<String, String> cache = new LruCache<>(2);
        assertThatThrownBy(() -> cache.put(null, "x")).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> cache.put("x", null)).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> cache.get(null)).isInstanceOf(NullPointerException.class);
    }
}
