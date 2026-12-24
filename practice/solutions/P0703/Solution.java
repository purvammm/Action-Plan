import java.util.*;

class KthLargest {
    // Invariant: heap holds the k largest values seen so far (all of them while fewer than k have
    // arrived), so its root, the smallest of them, is the kth largest.
    private final int k;
    private final PriorityQueue<Integer> heap = new PriorityQueue<>();   // a min-heap

    public KthLargest(int k, int[] nums) {
        this.k = k;
        for (int x : nums) keep(x);
        Trace.row("call", "KthLargest(" + k + ", " + Arrays.toString(nums) + ")", "heap, smallest first", sortedHeap(), "returns", null); // @trace
    }

    public int add(int val) {
        keep(val);
        Trace.row("call", "add(" + val + ")", "heap, smallest first", sortedHeap(), "returns", heap.peek()); // @trace
        return heap.peek();
    }

    private void keep(int x) {
        heap.offer(x);
        if (heap.size() > k) heap.poll();     // the smallest of k + 1 values is not among the k largest
    }

    private List<Integer> sortedHeap() { List<Integer> s = new ArrayList<>(heap); Collections.sort(s); return s; } // @trace
}
