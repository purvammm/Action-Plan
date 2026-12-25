package example.sangam.lru;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.BiConsumer;

/**
 * Least-recently-used cache with O(1) get and put: a hash map finds a key's node, and a doubly linked list keeps
 * the nodes in recency order (most recent next to the head sentinel, least recent next to the tail sentinel).
 * get and put move the node to the front; when a put would exceed the capacity, the node at the back is evicted.
 *
 * <p>Not thread-safe: see {@link ThreadSafeLruCache}. The course's cache simulator ({@code SDModels.cache}, policy
 * {@code lru}) implements the same rules; {@code tools/compare-models.mjs} checks the eviction order on seeded
 * operation streams (see {@link LruModelDump}).
 */
public final class LruCache<K, V> implements Cache<K, V> {

    private static final class Node<K, V> {
        final K key;
        V value;
        Node<K, V> prev;
        Node<K, V> next;

        Node(K key, V value) {
            this.key = key;
            this.value = value;
        }
    }

    private final int capacity;
    private final Map<K, Node<K, V>> index;
    private final Node<K, V> head = new Node<>(null, null);
    private final Node<K, V> tail = new Node<>(null, null);
    private final BiConsumer<? super K, ? super V> onEvict;

    public LruCache(int capacity) {
        this(capacity, (k, v) -> { });
    }

    /** @param onEvict called with each evicted entry, oldest first (not called for replaced values) */
    public LruCache(int capacity, BiConsumer<? super K, ? super V> onEvict) {
        if (capacity < 1) {
            throw new IllegalArgumentException("capacity must be at least 1, got " + capacity);
        }
        this.capacity = capacity;
        this.index = HashMap.newHashMap(capacity);
        this.onEvict = Objects.requireNonNull(onEvict, "onEvict");
        head.next = tail;
        tail.prev = head;
    }

    @Override
    public Optional<V> get(K key) {
        Node<K, V> node = index.get(Objects.requireNonNull(key, "key"));
        if (node == null) {
            return Optional.empty();
        }
        moveToFront(node);
        return Optional.of(node.value);
    }

    @Override
    public void put(K key, V value) {
        Objects.requireNonNull(key, "key");
        Objects.requireNonNull(value, "value");
        Node<K, V> node = index.get(key);
        if (node != null) {
            node.value = value;
            moveToFront(node);
            return;
        }
        if (index.size() == capacity) {
            Node<K, V> eldest = tail.prev;
            unlink(eldest);
            index.remove(eldest.key);
            onEvict.accept(eldest.key, eldest.value);
        }
        node = new Node<>(key, value);
        index.put(key, node);
        linkAtFront(node);
    }

    @Override
    public int size() {
        return index.size();
    }

    @Override
    public int capacity() {
        return capacity;
    }

    /** Keys from the most to the least recently used (O(n); for tests and debugging). */
    public List<K> keysByRecency() {
        List<K> keys = new ArrayList<>(index.size());
        for (Node<K, V> n = head.next; n != tail; n = n.next) {
            keys.add(n.key);
        }
        return keys;
    }

    private void moveToFront(Node<K, V> node) {
        unlink(node);
        linkAtFront(node);
    }

    private void linkAtFront(Node<K, V> node) {
        node.prev = head;
        node.next = head.next;
        head.next.prev = node;
        head.next = node;
    }

    private void unlink(Node<K, V> node) {
        node.prev.next = node.next;
        node.next.prev = node.prev;
        node.prev = null;
        node.next = null;
    }
}
