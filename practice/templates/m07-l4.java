import java.util.*;
import java.util.concurrent.ThreadLocalRandom;

// Lesson 7.4 · Sorting as a tool: selection without a full sort.
class SelectionTemplates {

    // Quickselect: the k-th largest value (k = 1 is the maximum) in O(n) expected time.
    // It reorders nums; copy the array first if the caller still needs the order.
    static int kthLargest(int[] nums, int k) {
        int target = nums.length - k;              // what varies: n - k for k-th largest, k - 1 for k-th smallest
        int lo = 0, hi = nums.length - 1;
        while (true) {
            // Invariant: the value that belongs at index target in sorted order lies in nums[lo..hi].
            int pivot = nums[ThreadLocalRandom.current().nextInt(lo, hi + 1)];
            int lt = lo, i = lo, gt = hi;          // [lo, lt) < pivot, [lt, i) == pivot, (gt, hi] > pivot
            while (i <= gt) {
                if (nums[i] < pivot) swap(nums, lt++, i++);
                else if (nums[i] > pivot) swap(nums, i, gt--);
                else i++;
            }
            if (target < lt) hi = lt - 1;          // keep only the side that holds the target
            else if (target > gt) lo = gt + 1;
            else return pivot;                     // target is inside the block equal to the pivot
        }
    }

    // Top k by frequency with buckets: O(n) time, because a count is an integer from 1 to n.
    static List<Integer> topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> freq = new HashMap<>();
        for (int x : nums) freq.merge(x, 1, Integer::sum);
        List<List<Integer>> bucket = new ArrayList<>();
        for (int f = 0; f <= nums.length; f++) bucket.add(new ArrayList<>());   // n + 1 buckets: counts 0..n
        for (Map.Entry<Integer, Integer> e : freq.entrySet()) bucket.get(e.getValue()).add(e.getKey());
        List<Integer> out = new ArrayList<>();
        // Invariant: out holds the values with the largest counts seen so far, from bucket n down to f + 1.
        for (int f = nums.length; f >= 1 && out.size() < k; f--)
            for (int x : bucket.get(f)) if (out.size() < k) out.add(x);
        return out;
    }

    // The k largest values with a min-heap of size k: O(n log k) time, O(k) space, works on a stream.
    static List<Integer> kLargest(int[] nums, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();   // what varies: the comparator (a key, a count)
        for (int x : nums) {
            heap.offer(x);
            if (heap.size() > k) heap.poll();      // Invariant: heap holds the k largest seen so far
        }
        return new ArrayList<>(heap);              // any order; poll repeatedly for ascending order
    }

    private static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
