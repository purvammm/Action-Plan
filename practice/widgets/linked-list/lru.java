// Mirror of the linked-list/lru engine (src/app/widgets/linked-list.js): an LRU cache from a hash
// map and a doubly linked list with two sentinels (LeetCode 146), as in the reference solution of
// P0146. The list runs from the most recently used key (head.next) to the least recently used
// (tail.prev); get and put move their node to the front, and a put into a full cache unlinks
// tail.prev first. The hidden driver (main) runs the ops ("put 1 10", "get 1"): "op" is the one
// it is running, "list" the keys from head.next to tail.prev, and "map" each cached key with the
// value of its node. The two one-line helpers that compute them are hidden (// @step).
// Check: node tools/verify-widgets.mjs --only linked-list/lru
import java.util.*;

class Lru {
    static String op = "";

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            op = "";
            LRUCache cache = new LRUCache(in.integer("capacity"));
            for (String o : in.strings("ops")) {
                op = o;
                String[] parts = o.split(" ");
                int key = Integer.parseInt(parts[1]);
                if (parts[0].equals("get")) {
                    cache.get(key);
                } else {
                    cache.put(key, Integer.parseInt(parts[2]));
                }
            }
        });
    }
}

// @code-start
class LRUCache {
    private static final class Node {
        int key, value;
        Node prev, next;
        Node(int key, int value) {
            this.key = key;
            this.value = value;
        }
    }

    private final int capacity;
    private final Map<Integer, Node> map = new HashMap<>();
    private final Node head = new Node(0, 0), tail = new Node(0, 0);

    public LRUCache(int capacity) {
        this.capacity = capacity;
        head.next = tail;
        tail.prev = head;
        Steps.after("Create the cache with two sentinels", "capacity", capacity, "list", keys(), "map", values()); // @step
    }

    public int get(int key) {
        Node node = map.get(key);
        if (node == null) {
            Steps.before("Get: look up, then move to the front", "op", Lru.op, "key", key, "list", keys(), "map", values(), "returns", -1); // @step
            return -1;
        }
        unlink(node);
        pushFront(node);
        Steps.before("Get: look up, then move to the front", "op", Lru.op, "key", key, "list", keys(), "map", values(), "returns", node.value); // @step
        return node.value;
    }

    public void put(int key, int value) {
        Node node = map.get(key);
        if (node != null) {
            node.value = value;
            unlink(node);
            pushFront(node);
            Steps.before("Put: update, or evict and insert", "op", Lru.op, "key", key, "list", keys(), "map", values()); // @step
            return;
        }
        if (map.size() == capacity) {
            Node lru = tail.prev;
            unlink(lru);
            map.remove(lru.key);
            Steps.after("Put: update, or evict and insert", "op", Lru.op, "key", key, "evicted", lru.key, "list", keys(), "map", values()); // @step
        }
        Node fresh = new Node(key, value);
        map.put(key, fresh);
        pushFront(fresh);
        Steps.after("Put: update, or evict and insert", "op", Lru.op, "key", key, "list", keys(), "map", values()); // @step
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
    private List<Integer> keys() { List<Integer> out = new ArrayList<>(); for (Node p = head.next; p != tail; p = p.next) out.add(p.key); return out; } // @step
    private Map<Integer, Integer> values() { Map<Integer, Integer> out = new TreeMap<>(); for (Map.Entry<Integer, Node> e : map.entrySet()) out.put(e.getKey(), e.getValue().value); return out; } // @step
}
// @code-end
