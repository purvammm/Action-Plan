import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// Lesson 10.5 · Rail Saathi's seat-availability service keeps the answers for the trains asked
// about most recently in an LRU cache of capacity 3: by hand (a HashMap plus a doubly linked list
// with two sentinels), then with LinkedHashMap in access order. Both must give the same answers.
// Run: java --source 21 SeatCache.java
public class SeatCache {
    static final class LruCache {
        private static final class Node {
            final int key;               // the key is kept in the node, so eviction can update the map
            int value;
            Node prev, next;
            Node(int key, int value) { this.key = key; this.value = value; }
        }

        private final int capacity;
        private final Map<Integer, Node> map = new HashMap<>();
        private final Node head = new Node(0, 0), tail = new Node(0, 0);   // sentinels

        LruCache(int capacity) {
            this.capacity = capacity;
            head.next = tail;
            tail.prev = head;
        }

        // Invariant: map holds exactly the cached keys, each with its node, and the list runs from
        // the most recently used key (head.next) to the least recently used (tail.prev).
        int get(int key) {
            Node node = map.get(key);
            if (node == null) return -1;
            unlink(node);
            pushFront(node);                 // a read is a use
            return node.value;
        }

        void put(int key, int value) {
            Node node = map.get(key);
            if (node != null) {              // look the key up first: an update never evicts
                node.value = value;
                unlink(node);
                pushFront(node);
                return;
            }
            if (map.size() == capacity) {
                Node lru = tail.prev;
                unlink(lru);
                map.remove(lru.key);         // the node's key is what makes this O(1)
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

        String order() {
            StringBuilder sb = new StringBuilder("[");
            for (Node p = head.next; p != tail; p = p.next) sb.append(sb.length() > 1 ? ", " : "").append(p.key);
            return sb.append("]").toString();
        }
    }

    /** The shortcut: LinkedHashMap already threads a doubly linked list through its entries. */
    static final class LinkedLru extends LinkedHashMap<Integer, Integer> {
        private final int capacity;

        LinkedLru(int capacity) {
            super(16, 0.75f, true);          // true: access order, least recently used first
            this.capacity = capacity;
        }

        @Override
        protected boolean removeEldestEntry(Map.Entry<Integer, Integer> eldest) {
            return size() > capacity;        // asked after put inserts a new key
        }
    }

    public static void main(String[] args) {
        LruCache byHand = new LruCache(3);
        LinkedLru shortcut = new LinkedLru(3);
        List<String> ops = List.of("put 101 40", "put 202 12", "put 303 0", "get 101", "put 404 25",
                                   "get 202", "put 303 7", "get 101", "put 505 18", "get 404");
        System.out.println("operation    returns (by hand | LinkedHashMap)    keys, most recent first (by hand | LinkedHashMap)");
        for (String op : ops) {
            String[] p = op.split(" ");
            int key = Integer.parseInt(p[1]);
            String a, b;
            if (p[0].equals("get")) {
                a = String.valueOf(byHand.get(key));
                b = String.valueOf(shortcut.getOrDefault(key, -1));   // getOrDefault is a use too
            } else {
                byHand.put(key, Integer.parseInt(p[2]));
                shortcut.put(key, Integer.parseInt(p[2]));
                a = b = "-";
            }
            System.out.printf("%-12s %-36s %s | %s%n", op, a + " | " + b, byHand.order(), shortcut.sequencedKeySet().reversed());
        }
    }
}
