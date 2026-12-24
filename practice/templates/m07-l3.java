import java.util.*;

// Lesson 7.3 · Linear-time sorts: count instead of compare when the keys are small integers.
class LinearSorts {

    // Stable counting sort of values in [0, maxValue]: O(n + maxValue) time and space.
    static int[] countingSort(int[] nums, int maxValue) {
        int[] count = new int[maxValue + 1];       // what varies: the key (value - min, a digit, a capped count)
        for (int x : nums) count[x]++;
        for (int v = 1; v <= maxValue; v++) count[v] += count[v - 1];
        // Invariant: count[v] = how many values are <= v = one past the last free slot for v.
        int[] out = new int[nums.length];
        for (int i = nums.length - 1; i >= 0; i--) out[--count[nums[i]]] = nums[i];   // right to left: stable
        return out;
    }

    // LSD radix sort of any ints: four stable counting passes on bytes, O(4 (n + 256)).
    static void radixSort(int[] a) {
        int[] out = new int[a.length];
        for (int shift = 0; shift < 32; shift += 8) {
            int[] count = new int[257];
            // Flipping the sign bit makes negative values sort before positive ones.
            for (int x : a) count[(((x ^ Integer.MIN_VALUE) >>> shift) & 0xFF) + 1]++;
            for (int v = 0; v < 256; v++) count[v + 1] += count[v];
            // Invariant: after the pass for byte b, a is sorted by its lowest b + 1 bytes.
            for (int x : a) out[count[((x ^ Integer.MIN_VALUE) >>> shift) & 0xFF]++] = x;
            int[] t = a; a = out; out = t;         // four swaps: the result ends in the caller's array
        }
    }

    // Buckets by a small integer key: bucket[f] lists the items whose key is f (here: a frequency).
    static List<List<Integer>> bucketByCount(Map<Integer, Integer> freq, int n) {
        List<List<Integer>> bucket = new ArrayList<>();
        for (int f = 0; f <= n; f++) bucket.add(new ArrayList<>());   // n + 1 buckets: keys 0..n
        for (Map.Entry<Integer, Integer> e : freq.entrySet()) bucket.get(e.getValue()).add(e.getKey());
        return bucket;
    }
}
