import java.util.*;

// Lesson 12.3 · Fix the bug: comparing with peek() before the heap holds k values.
public class PeekBug {
    public static void main(String[] args) {
        int[] nums = {5, 3, 1};
        System.out.println("buggy: " + buggy(nums, 2) + ", fixed: " + fixed(nums, 2));
    }

    static int buggy(int[] nums, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();
        for (int x : nums) {
            if (heap.isEmpty() || x > heap.peek()) {      // skips 3 and 1 while the heap holds one value
                heap.offer(x);
                if (heap.size() > k) heap.poll();
            }
        }
        return heap.peek();
    }

    static int fixed(int[] nums, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();
        for (int x : nums) {
            if (heap.size() < k) heap.offer(x);           // fill up to k first
            else if (x > heap.peek()) {
                heap.poll();
                heap.offer(x);
            }
        }
        return heap.peek();
    }
}
