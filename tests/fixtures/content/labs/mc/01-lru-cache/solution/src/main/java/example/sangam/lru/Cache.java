package example.sangam.lru;

import java.util.Optional;

/** A fixed-capacity cache. */
public interface Cache<K, V> {
    Optional<V> get(K key);

    void put(K key, V value);

    int size();
}
