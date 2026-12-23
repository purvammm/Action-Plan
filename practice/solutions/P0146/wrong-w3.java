// Wrong version w3 of P0146: Updating a key without refreshing it (generated from the reference by tools/run-java.mjs)
import java.util.*;

class LRUCache {
    // Invariant: map holds exactly the cached keys; the list runs from most recently used
    // (after head) to least recently used (before tail), and every list node is in the map.
    private static final class Node {
        int key, value;
        Node prev, next;
        Node(int key, int value) { this.key = key; this.value = value; }
    }

    private final int capacity;
    private final Map<Integer, Node> map = new HashMap<>();
    private final Node head = new Node(0, 0), tail = new Node(0, 0);   // sentinels

    public LRUCache(int capacity) {
        this.capacity = capacity;
        head.next = tail;
        tail.prev = head;
    }

    public int get(int key) {
        Node node = map.get(key);
        if (node == null) {
            return -1;
        }
        unlink(node);
        pushFront(node);                       // a read makes the key most recent
        return node.value;
    }

    public void put(int key, int value) {
        Node node = map.get(key);
        if (node != null) {
            node.value = value;
            return;
        }
        if (map.size() == capacity) {
            Node lru = tail.prev;              // least recently used
            unlink(lru);
            map.remove(lru.key);               // the node must know its key for this
        }
        Node fresh = new Node(key, value);
        map.put(key, fresh);
        pushFront(fresh);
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
