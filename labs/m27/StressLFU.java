import java.util.*;

// Lab M27 · A stress test for a design. The course harness checks LFU Cache on fixed tests; this
// file checks it on thousands of random operation sequences against ModelLFU, a slow version that
// is obviously correct because it does what the contract says: on eviction it scans every key for
// the smallest use count, breaking ties by the oldest last use. When the two disagree, it shrinks
// the sequence (dropping one operation at a time while they still disagree) and prints a short
// failing case in LeetCode's format. Paste your LFUCache class over the stub at the end of this
// file (the class only: java.util.* is imported here), then run:
//     java --source 21 StressLFU.java            (seed 460, 3000 sequences)
//     java --source 21 StressLFU.java 7 500      (another seed and count)
public class StressLFU {
    record Op(boolean put, int key, int value) {}

    public static void main(String[] args) {
        long seed = args.length > 0 ? Long.parseLong(args[0]) : 460;
        int trials = args.length > 1 ? Integer.parseInt(args[1]) : 3000;
        System.out.println("Stress test LFUCache · seed " + seed + " · " + trials + " random sequences");
        Random rnd = new Random(seed);
        for (int t = 1; t <= trials; t++) {
            int capacity = 1 + rnd.nextInt(3);
            List<Op> ops = new ArrayList<>();
            int len = 1 + rnd.nextInt(14);
            for (int i = 0; i < len; i++) ops.add(new Op(rnd.nextInt(5) < 3, rnd.nextInt(5), rnd.nextInt(100)));
            if (differs(capacity, ops)) {
                List<Op> small = shrink(capacity, ops);
                System.out.println();
                System.out.println("Mismatch on sequence " + t + ", shrunk from " + ops.size() + " to " + small.size() + " operations:");
                System.out.println("  ops:        " + opsLine(small));
                System.out.println("  args:       " + argsLine(capacity, small));
                System.out.println("  model:      " + run(capacity, small, true));
                System.out.println("  your class: " + run(capacity, small, false));
                System.out.println("STRESS FAIL LFUCache sequence " + t + " seed " + seed);
                return;
            }
        }
        System.out.println("No difference found in " + trials + " random sequences.");
        System.out.println("STRESS PASS LFUCache " + trials + " seed " + seed);
    }

    static boolean differs(int capacity, List<Op> ops) {
        return !run(capacity, ops, true).equals(run(capacity, ops, false));
    }

    // Greedy shrinking: remove any single operation whose removal keeps the mismatch, until none can go.
    static List<Op> shrink(int capacity, List<Op> ops) {
        List<Op> cur = new ArrayList<>(ops);
        boolean removed = true;
        while (removed) {
            removed = false;
            for (int i = 0; i < cur.size() && !removed; i++) {
                List<Op> shorter = new ArrayList<>(cur);
                shorter.remove(i);
                if (differs(capacity, shorter)) { cur = shorter; removed = true; }
            }
        }
        return cur;
    }

    // The outputs in LeetCode's format: null for the constructor and for put.
    static String run(int capacity, List<Op> ops, boolean model) {
        List<String> out = new ArrayList<>();
        out.add("null");
        try {
            ModelLFU m = model ? new ModelLFU(capacity) : null;
            LFUCache c = model ? null : new LFUCache(capacity);
            for (Op op : ops) {
                if (op.put()) {
                    if (model) m.put(op.key(), op.value()); else c.put(op.key(), op.value());
                    out.add("null");
                } else out.add(String.valueOf(model ? m.get(op.key()) : c.get(op.key())));
            }
        } catch (Throwable e) {
            out.add("threw " + e.getClass().getSimpleName());
        }
        return "[" + String.join(",", out) + "]";
    }

    static String opsLine(List<Op> ops) {
        StringBuilder sb = new StringBuilder("[\"LFUCache\"");
        for (Op op : ops) sb.append(op.put() ? ",\"put\"" : ",\"get\"");
        return sb.append("]").toString();
    }

    static String argsLine(int capacity, List<Op> ops) {
        StringBuilder sb = new StringBuilder("[[" + capacity + "]");
        for (Op op : ops) sb.append(op.put() ? ",[" + op.key() + "," + op.value() + "]" : ",[" + op.key() + "]");
        return sb.append("]").toString();
    }
}

// Slow and obviously correct: O(capacity) per eviction, which is fine for tests.
class ModelLFU {
    private final int capacity;
    private int clock = 0;                                   // increases on every use
    private final Map<Integer, int[]> entries = new HashMap<>();   // key -> {value, count, lastUse}

    ModelLFU(int capacity) { this.capacity = capacity; }

    int get(int key) {
        int[] e = entries.get(key);
        if (e == null) return -1;
        e[1]++;
        e[2] = ++clock;
        return e[0];
    }

    void put(int key, int value) {
        if (capacity <= 0) return;
        int[] e = entries.get(key);
        if (e != null) { e[0] = value; e[1]++; e[2] = ++clock; return; }   // an update is a use
        if (entries.size() == capacity) {
            int victim = -1;
            for (Map.Entry<Integer, int[]> x : entries.entrySet()) {
                int[] v = x.getValue();
                if (victim == -1) { victim = x.getKey(); continue; }
                int[] w = entries.get(victim);
                if (v[1] < w[1] || (v[1] == w[1] && v[2] < w[2])) victim = x.getKey();
            }
            entries.remove(victim);
        }
        entries.put(key, new int[]{value, 1, ++clock});
    }
}

// ---- Paste your LFUCache class over this stub. ----
class LFUCache {
    public LFUCache(int capacity) {
    }

    public int get(int key) {
        return -1;
    }

    public void put(int key, int value) {
    }
}
