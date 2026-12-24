import java.util.*;

// Lesson 12.3 · Top k and the k-th element with a heap of size k.
// Keep the k best candidates; the heap's root is the WORST of them, the one to throw out next.
// So: the k largest -> a min-heap; the k smallest or closest -> a max-heap.
class TopKTemplates {

    // The k-th largest value (k = 1 is the maximum). O(n log k) time, O(k) space, works on a stream.
    static int kthLargest(int[] nums, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();      // min-heap: the weakest kept value on top
        for (int x : nums) {
            // Invariant: heap holds the k largest values seen so far (all of them while fewer than k).
            if (heap.size() < k) heap.offer(x);
            else if (x > heap.peek()) {                           // only a value that beats the root can enter
                heap.poll();
                heap.offer(x);
            }
        }
        return heap.peek();
    }

    // The k items closest to a target by some key: a MAX-heap of size k on that key.
    // What varies: the key (a distance, a delay, a count) and the tie rule that makes the order total.
    static <T> List<T> kSmallestBy(Collection<T> items, int k, Comparator<T> better) {
        PriorityQueue<T> heap = new PriorityQueue<>(better.reversed());   // the worst kept item on top
        for (T item : items) {
            heap.offer(item);
            if (heap.size() > k) heap.poll();                     // drop the worst of k + 1
        }
        List<T> out = new ArrayList<>(heap);                      // array order, so sort the k items
        out.sort(better);
        return out;
    }

    // Top k by frequency with a heap of size k over the distinct values: O(n + d log k).
    static List<Integer> topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> freq = new HashMap<>();
        for (int x : nums) freq.merge(x, 1, Integer::sum);
        Comparator<Map.Entry<Integer, Integer>> byCount =
                Map.Entry.<Integer, Integer>comparingByValue().thenComparing(Map.Entry.comparingByKey());
        PriorityQueue<Map.Entry<Integer, Integer>> heap = new PriorityQueue<>(byCount);   // least frequent on top
        for (Map.Entry<Integer, Integer> e : freq.entrySet()) {
            heap.offer(e);
            if (heap.size() > k) heap.poll();
        }
        List<Integer> out = new ArrayList<>();
        while (!heap.isEmpty()) out.add(heap.poll().getKey());   // least frequent first
        Collections.reverse(out);
        return out;
    }
}
