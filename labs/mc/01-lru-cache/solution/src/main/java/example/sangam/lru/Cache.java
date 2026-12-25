package example.sangam.lru;

import java.util.Optional;

/** A fixed-capacity key-value cache. Keys and values must not be null. */
public interface Cache<K, V> {

    /** The value for the key, if it is cached. */
    Optional<V> get(K key);

    /** Stores or replaces the value; when the cache is full this evicts another entry first. */
    void put(K key, V value);

    /** Entries currently cached. */
    int size();

    /** The most entries the cache holds. */
    int capacity();
}
