package example.sangam.lru;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.BiConsumer;

/**
 * A thread-safe LRU cache: an {@link LruCache} behind one {@link ReentrantLock}.
 *
 * <p>Every get changes the recency order, so reads need the same exclusive lock as writes; a read-write lock would
 * not help. One lock keeps the code obviously correct and is fast enough for moderate contention. Libraries built
 * for heavy contention (Caffeine, for example) record reads in striped buffers and replay them under the lock in
 * batches, or approximate LRU with sampling.
 */
public final class ThreadSafeLruCache<K, V> implements Cache<K, V> {
    private final LruCache<K, V> cache;
    private final ReentrantLock lock = new ReentrantLock();

    public ThreadSafeLruCache(int capacity) {
        this.cache = new LruCache<>(capacity);
    }

    /** @param onEvict called under the lock, so keep it short and never call back into this cache */
    public ThreadSafeLruCache(int capacity, BiConsumer<? super K, ? super V> onEvict) {
        this.cache = new LruCache<>(capacity, onEvict);
    }

    @Override
    public Optional<V> get(K key) {
        lock.lock();
        try {
            return cache.get(key);
        } finally {
            lock.unlock();
        }
    }

    @Override
    public void put(K key, V value) {
        lock.lock();
        try {
            cache.put(key, value);
        } finally {
            lock.unlock();
        }
    }

    @Override
    public int size() {
        lock.lock();
        try {
            return cache.size();
        } finally {
            lock.unlock();
        }
    }

    @Override
    public int capacity() {
        return cache.capacity();
    }

    /** A snapshot of the keys from the most to the least recently used. */
    public List<K> keysByRecency() {
        lock.lock();
        try {
            return cache.keysByRecency();
        } finally {
            lock.unlock();
        }
    }
}
