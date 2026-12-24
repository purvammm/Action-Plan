import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;

// Lesson 10.5 · Pointer-heavy designs: a hash map finds a node in O(1), and a doubly linked list
// moves or removes that node in O(1). Sentinel nodes remove every null check.
class LruCacheTemplate {
    private static final class Node {
        final int key;                  // kept in the node: eviction must remove the key from the map
        int value;
        Node prev, next;
        Node(int key, int value) { this.key = key; this.value = value; }
    }

    private final int capacity;
    private final Map<Integer, Node> map = new HashMap<>();
    private final Node head = new Node(0, 0), tail = new Node(0, 0);

    // Invariant: map holds exactly the keys in the list, each with its own node, and the list
    // runs from the most recently used key (head.next) to the least recently used (tail.prev).
    LruCacheTemplate(int capacity) {
        this.capacity = capacity;
        head.next = tail;
        tail.prev = head;
    }

    int get(int key) {
        Node node = map.get(key);
        if (node == null) return -1;
        moveToFront(node);              // a read is a use
        return node.value;
    }

    void put(int key, int value) {
        Node node = map.get(key);
        if (node != null) {             // 1. an existing key: update and refresh, never evict
            node.value = value;
            moveToFront(node);
            return;
        }
        if (map.size() == capacity) {   // 2. a new key and a full cache: evict the LRU key
            Node lru = tail.prev;
            unlink(lru);
            map.remove(lru.key);
        }
        Node fresh = new Node(key, value);   // 3. insert in both structures
        map.put(key, fresh);
        pushFront(fresh);
    }

    private void moveToFront(Node node) {
        unlink(node);
        pushFront(node);
    }

    private void unlink(Node node) {
        node.prev.next = node.next;
        node.next.prev = node.prev;
    }

    private void pushFront(Node node) {
        node.next = head.next;
        node.prev = head;
        head.next.prev = node;
        head.next = node;
    }
}

// The shortcut. What varies: the capacity test (entries, or a total weight), and whether a read
// refreshes an entry (access order, true) or not (insertion order, false: a FIFO cache).
class LruShortcut<K, V> extends LinkedHashMap<K, V> {
    private final int capacity;

    LruShortcut(int capacity) {
        super(16, 0.75f, true);         // true = access order: least recently used first
        this.capacity = capacity;
    }

    @Override
    protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
        return size() > capacity;       // called by put and putAll after a new key is inserted
    }
}

// Deep copy of a list whose nodes also have a random pointer.
class RandomListCopy {
    static final class Node {
        int val;
        Node next, random;
        Node(int val) { this.val = val; }
    }

    // Two passes over a map from each original node to its copy: O(n) time, O(n) extra space.
    // Invariant: after pass 1 every original node has exactly one copy; pass 2 points every
    // copy's next and random at copies, never at originals.
    static Node copyWithMap(Node head) {
        Map<Node, Node> copyOf = new HashMap<>();   // identity keys: Node does not override equals
        for (Node cur = head; cur != null; cur = cur.next) copyOf.put(cur, new Node(cur.val));
        for (Node cur = head; cur != null; cur = cur.next) {
            copyOf.get(cur).next = copyOf.get(cur.next);
            copyOf.get(cur).random = copyOf.get(cur.random);
        }
        return copyOf.get(head);
    }

    // O(1) extra space: weave each copy in after its original, so the copy of x is x.next; set
    // the randoms; then unweave and restore the original list.
    static Node copyByWeaving(Node head) {
        for (Node cur = head; cur != null; cur = cur.next.next) {
            Node copy = new Node(cur.val);
            copy.next = cur.next;
            cur.next = copy;
        }
        for (Node cur = head; cur != null; cur = cur.next.next) {
            if (cur.random != null) cur.next.random = cur.random.next;
        }
        Node dummy = new Node(0), tail = dummy;
        for (Node cur = head; cur != null; cur = cur.next) {
            Node copy = cur.next;
            cur.next = copy.next;
            tail.next = copy;
            tail = copy;
        }
        return dummy.next;
    }
}
