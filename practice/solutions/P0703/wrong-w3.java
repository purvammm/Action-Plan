// Wrong version w3 of P0703: Skipping small values before the heap is full (generated from the reference by tools/run-java.mjs)
import java.util.*;

class KthLargest {
    // Invariant: heap holds the k largest values seen so far (all of them while fewer than k have
    // arrived), so its root, the smallest of them, is the kth largest.
    private final int k;
    private final PriorityQueue<Integer> heap = new PriorityQueue<>();   // a min-heap

    public KthLargest(int k, int[] nums) {
        this.k = k;
        for (int x : nums) keep(x);
    }

    public int add(int val) {
        keep(val);
        return heap.peek();
    }

    private void keep(int x) {
        if (heap.isEmpty() || x > heap.peek()) {   // only values above the root can matter
            heap.offer(x);
            if (heap.size() > k) heap.poll();
        }
    }

}
