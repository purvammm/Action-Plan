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
            Trace.row("call", "get(" + key + ")", "returns", -1, "keys, most recent first", order()); // @trace
            return -1;
        }
        unlink(node);
        pushFront(node);                       // a read makes the key most recent
        Trace.row("call", "get(" + key + ")", "returns", node.value, "keys, most recent first", order()); // @trace
        return node.value;
    }

    public void put(int key, int value) {
        Node node = map.get(key);
        if (node != null) {
            node.value = value;
            unlink(node);
            pushFront(node);
            Trace.row("call", "put(" + key + ", " + value + ")", "returns", null, "keys, most recent first", order()); // @trace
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
        Trace.row("call", "put(" + key + ", " + value + ")", "returns", null, "keys, most recent first", order()); // @trace
    }

    private List<Integer> order() { List<Integer> o = new ArrayList<>(); for (Node n = head.next; n != tail; n = n.next) o.add(n.key); return o; } // @trace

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
