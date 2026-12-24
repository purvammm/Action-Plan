// Wrong version w3 of P0460: A HashSet for each count (generated from the reference by tools/run-java.mjs)
import java.util.*;

class LFUCache {
    private final int capacity;
    private final Map<Integer, Integer> values = new HashMap<>();
    private final Map<Integer, Integer> counts = new HashMap<>();
    private final Map<Integer, Set<Integer>> keysByCount = new HashMap<>();
    private int minCount = 0;

    public LFUCache(int capacity) {
        this.capacity = capacity;
    }

    public int get(int key) {
        Integer value = values.get(key);
        if (value == null) return -1;
        touch(key);
        return value;
    }

    public void put(int key, int value) {
        if (values.containsKey(key)) {
            values.put(key, value);
            touch(key);
            return;
        }
        if (values.size() == capacity) {
            Set<Integer> coldest = keysByCount.get(minCount);
            int victim = coldest.iterator().next();             // a HashSet has no recency order
            coldest.remove(victim);
            if (coldest.isEmpty()) keysByCount.remove(minCount);
            values.remove(victim);
            counts.remove(victim);
        }
        values.put(key, value);
        counts.put(key, 1);
        keysByCount.computeIfAbsent(1, c -> new HashSet<>()).add(key);
        minCount = 1;
    }

    private void touch(int key) {
        int f = counts.get(key);
        Set<Integer> set = keysByCount.get(f);
        set.remove(key);
        if (set.isEmpty()) {
            keysByCount.remove(f);
            if (minCount == f) minCount = f + 1;
        }
        counts.put(key, f + 1);
        keysByCount.computeIfAbsent(f + 1, c -> new HashSet<>()).add(key);
    }
}
