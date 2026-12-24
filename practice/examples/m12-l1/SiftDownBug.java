import java.util.*;

// Lesson 12.1 · Fix the bug: a sift-down that only ever looks at the left child.
public class SiftDownBug {
    public static void main(String[] args) {
        int[] heap = {1, 5, 2, 6, 7, 3, 4};            // a valid min-heap
        System.out.println("buggy: " + drain(heap.clone(), false));
        System.out.println("fixed: " + drain(heap.clone(), true));
    }

    static List<Integer> drain(int[] heap, boolean fixed) {
        List<Integer> out = new ArrayList<>();
        for (int size = heap.length; size > 0; size--) {
            out.add(heap[0]);
            heap[0] = heap[size - 1];
            siftDown(heap, 0, size - 1, fixed);
        }
        return out;
    }

    static void siftDown(int[] heap, int i, int n, boolean fixed) {
        while (2 * i + 1 < n) {
            int child = 2 * i + 1;
            if (fixed && child + 1 < n && heap[child + 1] < heap[child]) child++;   // the missing line
            if (heap[i] <= heap[child]) break;
            int t = heap[i]; heap[i] = heap[child]; heap[child] = t;
            i = child;
        }
    }
}
