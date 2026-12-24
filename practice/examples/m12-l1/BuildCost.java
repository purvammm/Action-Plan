import java.util.*;

// Lesson 12.1 · How many swaps does it take to build a min-heap of n values?
// n offers (sift-up from each new leaf) against Floyd's heapify (sift-down from n / 2 - 1 back to 0).
public class BuildCost {
    public static void main(String[] args) {
        for (int n : new int[]{1_000, 1_000_000}) {
            System.out.println("n = " + n + ": the heights of the nodes add up to " + sumOfHeights(n)
                    + " = n - bitCount(n) = " + (n - Integer.bitCount(n)));
            System.out.printf(Locale.ROOT, "  %-18s %14s %14s%n", "input", "n offers", "heapify");
            Random rnd = new Random(12);
            int[] random = new int[n];
            for (int i = 0; i < n; i++) random[i] = rnd.nextInt();
            int[] increasing = new int[n], decreasing = new int[n];
            for (int i = 0; i < n; i++) { increasing[i] = i; decreasing[i] = n - i; }
            row("increasing", increasing);
            row("random (seed 12)", random);
            row("decreasing", decreasing);
        }
        boolean all = true;
        for (int n = 1; n <= 10_000; n++) all &= sumOfHeights(n) == n - Integer.bitCount(n);
        System.out.println("sum of heights == n - bitCount(n) for every n from 1 to 10000: " + all);
    }

    static void row(String name, int[] values) {
        int[] byOffers = new int[values.length];
        long upSwaps = 0;
        for (int size = 0; size < values.length; size++) {
            byOffers[size] = values[size];
            upSwaps += siftUp(byOffers, size);
        }
        int[] byHeapify = values.clone();
        long downSwaps = 0;
        for (int start = byHeapify.length / 2 - 1; start >= 0; start--) downSwaps += siftDown(byHeapify, start, byHeapify.length);
        System.out.printf(Locale.ROOT, "  %-18s %,14d %,14d%n", name, upSwaps, downSwaps);
    }

    // The height of index i is the length of the longest path from i down to a leaf.
    static long sumOfHeights(int n) {
        int[] height = new int[n];
        long sum = 0;
        for (int i = n - 1; i >= 0; i--) {
            int left = 2 * i + 1, right = left + 1;
            if (left < n) height[i] = 1 + Math.max(height[left], right < n ? height[right] : 0);
            sum += height[i];
        }
        return sum;
    }

    static int siftUp(int[] heap, int i) {
        int swaps = 0;
        while (i > 0) {
            int parent = (i - 1) / 2;
            if (heap[parent] <= heap[i]) break;
            int t = heap[i]; heap[i] = heap[parent]; heap[parent] = t;
            i = parent;
            swaps++;
        }
        return swaps;
    }

    static int siftDown(int[] heap, int i, int n) {
        int swaps = 0;
        while (2 * i + 1 < n) {
            int child = 2 * i + 1;
            if (child + 1 < n && heap[child + 1] < heap[child]) child++;
            if (heap[i] <= heap[child]) break;
            int t = heap[i]; heap[i] = heap[child]; heap[child] = t;
            i = child;
            swaps++;
        }
        return swaps;
    }
}
