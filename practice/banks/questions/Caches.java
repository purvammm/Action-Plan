// Caches.java · an LRU cache two ways (a HashMap plus a doubly linked list with sentinels, and
// LinkedHashMap in access order with removeEldestEntry) and an O(1) LFU cache, each checked against
// a slow, obviously correct simulation on random operations.
// Questions: int-lru-lfu, int-linkedhashmap, int-sentinels.
// Run: java --source 21 Caches.java
import java.util.*;

public class Caches {
    // ---- LRU: map from key to node, list from most recent (head.next) to least recent (tail.prev).
    static final class Lru {
        static final class Node { int key, val; Node prev, next; Node(int k, int v) { key = k; val = v; } }
        final int cap; final Map<Integer, Node> map = new HashMap<>();
        final Node head = new Node(0, 0), tail = new Node(0, 0);
        Lru(int cap) { this.cap = cap; head.next = tail; tail.prev = head; }
        void unlink(Node x) { x.prev.next = x.next; x.next.prev = x.prev; }
        void pushFront(Node x) { x.next = head.next; x.prev = head; head.next.prev = x; head.next = x; }
        int get(int k) { Node x = map.get(k); if (x == null) return -1; unlink(x); pushFront(x); return x.val; }
        void put(int k, int v) {
            Node x = map.get(k);
            if (x != null) { x.val = v; unlink(x); pushFront(x); return; }
            if (map.size() == cap) { Node lru = tail.prev; unlink(lru); map.remove(lru.key); }
            x = new Node(k, v); map.put(k, x); pushFront(x);
        }
    }
    static final class LhmLru<K, V> extends LinkedHashMap<K, V> {
        final int cap;
        LhmLru(int cap) { super(16, 0.75f, true); this.cap = cap; }
        @Override protected boolean removeEldestEntry(Map.Entry<K, V> eldest) { return size() > cap; }
    }
    // ---- LFU: key -> node, frequency -> list of nodes in recency order, and the minimum frequency.
    static final class Lfu {
        static final class Node { int key, val, freq = 1; Node prev, next; Node(int k, int v) { key = k; val = v; } }
        static final class DList {
            final Node head = new Node(0, 0), tail = new Node(0, 0); int size;
            DList() { head.next = tail; tail.prev = head; }
            void addFront(Node x) { x.next = head.next; x.prev = head; head.next.prev = x; head.next = x; size++; }
            void remove(Node x) { x.prev.next = x.next; x.next.prev = x.prev; size--; }
            Node last() { return tail.prev; }
        }
        final int cap; int minFreq;
        final Map<Integer, Node> nodes = new HashMap<>();
        final Map<Integer, DList> byFreq = new HashMap<>();
        Lfu(int cap) { this.cap = cap; }
        void touch(Node x) {
            DList l = byFreq.get(x.freq);
            l.remove(x);
            if (l.size == 0 && minFreq == x.freq) minFreq++;
            x.freq++;
            byFreq.computeIfAbsent(x.freq, f -> new DList()).addFront(x);
        }
        int get(int k) { Node x = nodes.get(k); if (x == null) return -1; touch(x); return x.val; }
        void put(int k, int v) {
            if (cap == 0) return;
            Node x = nodes.get(k);
            if (x != null) { x.val = v; touch(x); return; }
            if (nodes.size() == cap) { Node evict = byFreq.get(minFreq).last(); byFreq.get(minFreq).remove(evict); nodes.remove(evict.key); }
            x = new Node(k, v); nodes.put(k, x);
            byFreq.computeIfAbsent(1, f -> new DList()).addFront(x);
            minFreq = 1;
        }
    }
    // ---- Slow references: a list scanned on every call.
    static final class SlowCache {
        final int cap; final boolean lfu; long clock;
        final List<long[]> entries = new ArrayList<>();          // {key, value, uses, lastUse}
        SlowCache(int cap, boolean lfu) { this.cap = cap; this.lfu = lfu; }
        long[] find(int k) { for (long[] e : entries) if (e[0] == k) return e; return null; }
        int get(int k) { long[] e = find(k); if (e == null) return -1; e[2]++; e[3] = ++clock; return (int) e[1]; }
        void put(int k, int v) {
            long[] e = find(k);
            if (e != null) { e[1] = v; e[2]++; e[3] = ++clock; return; }
            if (entries.size() == cap) {
                long[] victim = null;
                for (long[] x : entries) if (victim == null || (lfu && (x[2] < victim[2] || x[2] == victim[2] && x[3] < victim[3])) || (!lfu && x[3] < victim[3])) victim = x;
                entries.remove(victim);
            }
            entries.add(new long[]{k, v, 1, ++clock});
        }
    }

    public static void main(String[] args) {
        // A short Rail Saathi trace: seat maps of trains cached by train number, capacity 2.
        Lru lru = new Lru(2);
        LhmLru<Integer, Integer> lhm = new LhmLru<>(2);
        StringBuilder t = new StringBuilder();
        lru.put(4300, 1); lhm.put(4300, 1);
        lru.put(5100, 2); lhm.put(5100, 2);
        t.append("get 4300 -> ").append(lru.get(4300)).append('/').append(lhm.get(4300));
        lru.put(7400, 3); lhm.put(7400, 3);
        t.append("; put 7400 evicts 5100: get 5100 -> ").append(lru.get(5100)).append('/').append(lhm.getOrDefault(5100, -1));
        t.append("; LinkedHashMap order, eldest first: ").append(lhm.keySet());
        System.out.println("LRU (hand-written/LinkedHashMap): " + t);
        LinkedHashMap<String, Integer> order = new LinkedHashMap<>(16, 0.75f, true);
        order.put("A", 1); order.put("B", 2); order.put("C", 3);
        order.containsKey("A");
        String afterContains = order.keySet().toString();
        order.get("A");
        System.out.println("access order after put A, B, C: containsKey(\"A\") leaves " + afterContains + ", get(\"A\") gives " + order.keySet());
        try { for (String k : order.keySet()) order.get(k); } catch (java.util.ConcurrentModificationException ex) { System.out.println("calling get while iterating an access-order LinkedHashMap: ConcurrentModificationException"); }

        Lfu lfu = new Lfu(2);
        lfu.put(4300, 1); lfu.put(5100, 2);
        lfu.get(4300); lfu.get(4300); lfu.get(5100);
        lfu.put(7400, 3);                                     // 5100 has 2 uses, 4300 has 3: evict 5100
        System.out.println("LFU: after 4300 used 3 times and 5100 twice, put 7400 evicts 5100: get 5100 -> " + lfu.get(5100) + ", get 4300 -> " + lfu.get(4300));

        Random rnd = new Random(31);
        boolean lruOk = true, lfuOk = true, lhmOk = true;
        for (int trial = 0; trial < 200; trial++) {
            int cap = 1 + rnd.nextInt(6);
            Lru a = new Lru(cap); LhmLru<Integer, Integer> b = new LhmLru<>(cap); SlowCache s = new SlowCache(cap, false);
            Lfu c = new Lfu(cap); SlowCache sf = new SlowCache(cap, true);
            for (int op = 0; op < 500; op++) {
                int k = rnd.nextInt(10), v = rnd.nextInt(100);
                if (rnd.nextBoolean()) { a.put(k, v); b.put(k, v); s.put(k, v); c.put(k, v); sf.put(k, v); }
                else {
                    int want = s.get(k), wantF = sf.get(k);
                    if (a.get(k) != want) lruOk = false;
                    if (b.getOrDefault(k, -1) != want) lhmOk = false;   // getOrDefault counts as an access
                    if (c.get(k) != wantF) lfuOk = false;
                }
            }
        }
        System.out.println("200 random runs of 500 operations: hand-written LRU agrees " + lruOk + ", LinkedHashMap LRU agrees " + lhmOk + ", LFU agrees " + lfuOk);
    }
}
