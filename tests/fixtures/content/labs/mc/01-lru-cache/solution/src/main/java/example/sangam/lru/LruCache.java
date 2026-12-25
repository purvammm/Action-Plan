package example.sangam.lru;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.locks.ReentrantLock;

/** LRU cache: a map for lookup and a doubly linked list for recency, guarded by one lock. */
public final class LruCache<K, V> implements Cache<K, V> {
    private final class Node {
        final K key;
        V value;
        Node prev;
        Node next;

        Node(K key, V value) {
            this.key = key;
            this.value = value;
        }
    }

    private final int capacity;
    private final Map<K, Node> index = new HashMap<>();
    private final ReentrantLock lock = new ReentrantLock();
    private Node head;
    private Node tail;

    public LruCache(int capacity) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be at least 1");
        this.capacity = capacity;
    }

    @Override
    public Optional<V> get(K key) {
        lock.lock();
        try {
            Node n = index.get(key);
            if (n == null) return Optional.empty();
            moveToHead(n);
            return Optional.of(n.value);
        } finally {
            lock.unlock();
        }
    }

    @Override
    public void put(K key, V value) {
        lock.lock();
        try {
            Node n = index.get(key);
            if (n != null) {
                n.value = value;
                moveToHead(n);
                return;
            }
            if (index.size() == capacity) {
                index.remove(tail.key);
                unlink(tail);
            }
            n = new Node(key, value);
            index.put(key, n);
            linkAtHead(n);
        } finally {
            lock.unlock();
        }
    }

    @Override
    public int size() {
        lock.lock();
        try {
            return index.size();
        } finally {
            lock.unlock();
        }
    }

    private void moveToHead(Node n) {
        if (n == head) return;
        unlink(n);
        linkAtHead(n);
    }

    private void linkAtHead(Node n) {
        n.prev = null;
        n.next = head;
        if (head != null) head.prev = n;
        head = n;
        if (tail == null) tail = n;
    }

    private void unlink(Node n) {
        if (n.prev != null) n.prev.next = n.next; else head = n.next;
        if (n.next != null) n.next.prev = n.prev; else tail = n.prev;
        n.prev = null;
        n.next = null;
    }
}
