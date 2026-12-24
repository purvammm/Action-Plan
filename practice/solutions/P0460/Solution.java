import java.util.*;

class LFUCache {
    // Invariant: values and counts hold exactly the cached keys. keysByCount maps each use count f
    // to the keys used exactly f times, least recently used first, and holds no empty sets.
    // minCount is the smallest count in keysByCount whenever the cache is not empty.
    private final int capacity;
    private final Map<Integer, Integer> values = new HashMap<>();
    private final Map<Integer, Integer> counts = new HashMap<>();
    private final Map<Integer, LinkedHashSet<Integer>> keysByCount = new HashMap<>();
    private int minCount = 0;

    public LFUCache(int capacity) {
        this.capacity = capacity;
    }

    public int get(int key) {
        Integer value = values.get(key);
        if (value == null) {
            Trace.row("call", "get(" + key + ")", "returns", -1, "counts", new TreeMap<>(counts), "keys by count, LRU first", snapshot(), "minCount", minCount); // @trace
            return -1;
        }
        touch(key);
        Trace.row("call", "get(" + key + ")", "returns", value, "counts", new TreeMap<>(counts), "keys by count, LRU first", snapshot(), "minCount", minCount); // @trace
        return value;
    }

    public void put(int key, int value) {
        if (values.containsKey(key)) {
            values.put(key, value);
            touch(key);                                         // an update is a use as well
            Trace.row("call", "put(" + key + ", " + value + ")", "returns", null, "counts", new TreeMap<>(counts), "keys by count, LRU first", snapshot(), "minCount", minCount); // @trace
            return;
        }
        if (values.size() == capacity) {
            LinkedHashSet<Integer> coldest = keysByCount.get(minCount);
            int victim = coldest.removeFirst();                 // least recent among the least used
            if (coldest.isEmpty()) keysByCount.remove(minCount);
            values.remove(victim);
            counts.remove(victim);
        }
        values.put(key, value);
        counts.put(key, 1);
        keysByCount.computeIfAbsent(1, c -> new LinkedHashSet<>()).add(key);
        minCount = 1;                                           // a new key is the least used of all
        Trace.row("call", "put(" + key + ", " + value + ")", "returns", null, "counts", new TreeMap<>(counts), "keys by count, LRU first", snapshot(), "minCount", minCount); // @trace
    }

    // One more use of a cached key: move it from the set for its count f to the end of the set for f + 1.
    private void touch(int key) {
        int f = counts.get(key);
        LinkedHashSet<Integer> set = keysByCount.get(f);
        set.remove(key);
        if (set.isEmpty()) {
            keysByCount.remove(f);
            if (minCount == f) minCount = f + 1;                // it was the last key with the minimum count
        }
        counts.put(key, f + 1);
        keysByCount.computeIfAbsent(f + 1, c -> new LinkedHashSet<>()).add(key);
    }

    private Map<Integer, List<Integer>> snapshot() { Map<Integer, List<Integer>> m = new TreeMap<>(); for (Map.Entry<Integer, LinkedHashSet<Integer>> e : keysByCount.entrySet()) m.put(e.getKey(), new ArrayList<>(e.getValue())); return m; } // @trace
}
