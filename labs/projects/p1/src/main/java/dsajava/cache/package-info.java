/**
 * An LRU cache (milestones after M10, lesson 10.5, and after M27, lesson 27.1).
 *
 * <p>Build here: {@code LruCache<K, V>} with a capacity, {@code get} and {@code put} in O(1):
 * a hash map from each key to its node in a doubly linked list, ordered from the most to the
 * least recently used, between two sentinel nodes. After M27, write the invariants first and
 * check them after every operation in a test.
 *
 * <p>Reference for the randomised test: {@code java.util.LinkedHashMap} created with
 * {@code accessOrder = true} and a {@code removeEldestEntry} that returns
 * {@code size() > capacity}.
 */
package dsajava.cache;
