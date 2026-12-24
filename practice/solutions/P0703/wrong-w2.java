// Wrong version w2 of P0703: Loading nums without trimming (generated from the reference by tools/run-java.mjs)
import java.util.*;

class KthLargest {
    // Invariant: heap holds the k largest values seen so far (all of them while fewer than k have
    // arrived), so its root, the smallest of them, is the kth largest.
    private final int k;
    private final PriorityQueue<Integer> heap = new PriorityQueue<>();   // a min-heap

    public KthLargest(int k, int[] nums) {
        this.k = k;
        for (int x : nums) heap.offer(x);           // every initial value stays
    }

    public int add(int val) {
        keep(val);
        return heap.peek();
    }

    private void keep(int x) {
        heap.offer(x);
        if (heap.size() > k) heap.poll();     // the smallest of k + 1 values is not among the k largest
    }

}
