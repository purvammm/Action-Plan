import java.util.ArrayList;
import java.util.List;

// Lesson 27.1 · Designing with invariants. The checklist:
//   1. list the operations and the cost each must have;
//   2. choose one structure per operation that must be fast;
//   3. write one line per field: what it means, and the invariants that tie the fields together;
//   4. make every operation restore every invariant before it returns;
//   5. write checkRep() and call it after every operation of a random test against a slow model.

// Snapshot array (LeetCode 1146). set O(1) amortised, snap O(1), get O(log v) for v versions of i.
class VersionedArray {
    private int snapId = 0;                    // the id the next snap() returns; set() writes version snapId
    private final List<List<int[]>> history;   // history.get(i): (version, value) pairs, versions strictly
                                               // increasing; i's value at snapshot s is the last pair with
                                               // version <= s, or 0 if there is none

    VersionedArray(int n) {
        history = new ArrayList<>(n);
        for (int i = 0; i < n; i++) history.add(new ArrayList<>());
    }

    void set(int i, int value) {
        List<int[]> h = history.get(i);
        if (!h.isEmpty() && h.get(h.size() - 1)[0] == snapId) h.get(h.size() - 1)[1] = value;   // keeps versions strict
        else h.add(new int[]{snapId, value});
    }

    int snap() {
        return snapId++;                         // versions < snapId are frozen from now on
    }

    int get(int i, int s) {
        List<int[]> h = history.get(i);
        int lo = 0, hi = h.size();               // first pair with version > s
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (h.get(mid)[0] > s) hi = mid; else lo = mid + 1;
        }
        return lo == 0 ? 0 : h.get(lo - 1)[1];
    }

    void checkRep() {
        for (List<int[]> h : history)
            for (int k = 0; k < h.size(); k++)
                if (h.get(k)[0] > snapId || (k > 0 && h.get(k - 1)[0] >= h.get(k)[0])) throw new AssertionError("history order broken");
    }
}

// Product of the last k numbers (LeetCode 1352). O(1) per call.
class LastKProduct {
    private final List<Long> prefix = new ArrayList<>(List.of(1L));   // prefix.get(i): product of the first i
                                                                      // numbers since the latest 0 (all non-zero)
    void add(int x) {
        if (x == 0) { prefix.clear(); prefix.add(1L); }               // any window over the 0 is 0
        else prefix.add(prefix.get(prefix.size() - 1) * x);           // what varies: check the promised bounds
    }

    long product(int k) {
        int n = prefix.size() - 1;
        return k > n ? 0 : prefix.get(n) / prefix.get(n - k);
    }
}

// A hash set from scratch (LeetCode 705) with separate chaining. O(1) expected per call.
class IntHashSet {
    private List<List<Integer>> buckets = newTable(16);    // key k lives in buckets.get(index(k, capacity))
    private int size = 0;                                  // == total number of keys in all buckets

    private static List<List<Integer>> newTable(int capacity) {
        List<List<Integer>> t = new ArrayList<>(capacity);
        for (int i = 0; i < capacity; i++) t.add(new ArrayList<>());
        return t;
    }

    private static int index(int key, int capacity) {       // capacity is a power of two
        int h = Integer.hashCode(key);
        return (h ^ (h >>> 16)) & (capacity - 1);
    }

    void add(int key) {
        if (contains(key)) return;                            // no key twice: look before adding
        buckets.get(index(key, buckets.size())).add(key);
        if (++size > buckets.size() * 3 / 4) resize();        // keeps size <= 0.75 * capacity
    }

    void remove(int key) {
        if (buckets.get(index(key, buckets.size())).remove(Integer.valueOf(key))) size--;   // remove(Object), not remove(int)
    }

    boolean contains(int key) {
        return buckets.get(index(key, buckets.size())).contains(key);
    }

    private void resize() {
        List<List<Integer>> old = buckets;
        buckets = newTable(old.size() * 2);
        for (List<Integer> chain : old)
            for (int key : chain) buckets.get(index(key, buckets.size())).add(key);   // the NEW capacity
    }

    void checkRep() {
        int count = 0;
        for (int b = 0; b < buckets.size(); b++) {
            List<Integer> chain = buckets.get(b);
            for (int key : chain) {
                if (index(key, buckets.size()) != b) throw new AssertionError(key + " is in the wrong bucket");
                if (chain.indexOf(key) != chain.lastIndexOf(key)) throw new AssertionError(key + " is stored twice");
                count++;
            }
        }
        if (count != size) throw new AssertionError("size is " + size + " but " + count + " keys are stored");
    }
}
