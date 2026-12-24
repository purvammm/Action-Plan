import java.util.*;

class Brute {
    // Each key stores {value, use count, time of last use}; an eviction scans every key for the
    // smallest count, breaking ties by the oldest last use. O(capacity) per eviction, obviously right.
    private final int capacity;
    private final Map<Integer, long[]> entries = new HashMap<>();
    private long clock = 0;

    public Brute(int capacity) {
        this.capacity = capacity;
    }

    public int get(int key) {
        long[] e = entries.get(key);
        if (e == null) return -1;
        e[1]++;
        e[2] = ++clock;
        return (int) e[0];
    }

    public void put(int key, int value) {
        long[] e = entries.get(key);
        if (e != null) {
            e[0] = value;
            e[1]++;
            e[2] = ++clock;
            return;
        }
        if (entries.size() == capacity) {
            int victim = -1;
            long[] worst = null;
            for (Map.Entry<Integer, long[]> x : entries.entrySet()) {
                long[] v = x.getValue();
                if (worst == null || v[1] < worst[1] || (v[1] == worst[1] && v[2] < worst[2])) { worst = v; victim = x.getKey(); }
            }
            entries.remove(victim);
        }
        entries.put(key, new long[]{value, 1, ++clock});
    }
}
