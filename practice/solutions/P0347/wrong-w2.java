// Wrong version w2 of P0347: A heap that keeps the least frequent (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> freq = new HashMap<>();
        for (int x : nums) freq.merge(x, 1, Integer::sum);
        // Keep k candidates; poll() should remove the weakest one.
        PriorityQueue<Integer> heap = new PriorityQueue<>((a, b) -> Integer.compare(freq.get(b), freq.get(a)));
        for (int x : freq.keySet()) {
            heap.offer(x);
            if (heap.size() > k) heap.poll();
        }
        int[] top = new int[k];
        for (int i = 0; i < k; i++) top[i] = heap.poll();
        return top;
    }
}
