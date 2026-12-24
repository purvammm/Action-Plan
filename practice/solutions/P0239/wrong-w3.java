// Wrong version w3 of P0239: A PriorityQueue with remove(Object) (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] maxSlidingWindow(int[] nums, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>(Comparator.reverseOrder());   // largest on top
        int[] result = new int[nums.length - k + 1];
        for (int i = 0; i < nums.length; i++) {
            heap.offer(nums[i]);
            if (i >= k) heap.remove(nums[i - k]);        // a linear search through the heap
            if (i >= k - 1) result[i - k + 1] = heap.peek();
        }
        return result;
    }
}
