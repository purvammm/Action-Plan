package example.sangam.catalogue;

/**
 * A key-value cache with expiry: Valkey in the service ({@link ValkeyStore}), a map in the tests.
 * Implementations never throw: when the cache cannot be reached, get answers null (a miss) and set and
 * delete do nothing, so reads still work, only slower, while the cache is down (lesson 3.4).
 */
public interface CacheStore {

    /** The cached value, or null on a miss (or when the cache cannot be reached). */
    String get(String key);

    /** Stores the value for ttlSeconds (Valkey: SET key value EX ttlSeconds). */
    void set(String key, String value, long ttlSeconds);

    /** Removes the key (Valkey: DEL key). */
    void delete(String key);
}
