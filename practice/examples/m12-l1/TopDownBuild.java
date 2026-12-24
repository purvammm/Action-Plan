import java.util.*;

// Lesson 12.1 · Common mistake: running the heapify loop from the root downwards.
// Sift-down assumes that both subtrees below i are heaps already, which is only true bottom-up.
public class TopDownBuild {
    public static void main(String[] args) {
        int[] wrong = {5, 4, 3, 2, 1};
        for (int i = 0; i <= wrong.length / 2 - 1; i++) siftDown(wrong, i, wrong.length);   // top-down: wrong
        int[] right = {5, 4, 3, 2, 1};
        for (int i = right.length / 2 - 1; i >= 0; i--) siftDown(right, i, right.length);   // bottom-up
        System.out.println("top-down:  " + Arrays.toString(wrong) + " heap? " + isMinHeap(wrong));
        System.out.println("bottom-up: " + Arrays.toString(right) + " heap? " + isMinHeap(right));
    }

    static void siftDown(int[] heap, int i, int n) {
        while (2 * i + 1 < n) {
            int child = 2 * i + 1;
            if (child + 1 < n && heap[child + 1] < heap[child]) child++;
            if (heap[i] <= heap[child]) break;
            int t = heap[i]; heap[i] = heap[child]; heap[child] = t;
            i = child;
        }
    }

    static boolean isMinHeap(int[] heap) {
        for (int i = 1; i < heap.length; i++) if (heap[(i - 1) / 2] > heap[i]) return false;
        return true;
    }
}
