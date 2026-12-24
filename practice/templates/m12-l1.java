import java.util.*;

// Lesson 12.1 · The binary heap from scratch: a min-heap of ints stored in an array.
// Layout: the children of index i are 2i + 1 and 2i + 2, and the parent of i > 0 is (i - 1) / 2.
// Heap order, restored by every method: heap[(i - 1) / 2] <= heap[i] for 0 < i < size,
// so heap[0] is the minimum. Nothing else is ordered: the array is not sorted.
class BinaryHeapTemplates {

    // Call after writing a new value at index i, the first free leaf. O(log n).
    static void siftUp(int[] heap, int i) {
        // Invariant: every parent-child pair is in order except possibly heap[i] and its parent.
        while (i > 0) {
            int parent = (i - 1) / 2;
            if (heap[parent] <= heap[i]) return;           // what varies: >= for a max-heap
            swap(heap, i, parent);
            i = parent;
        }
    }

    // Moves heap[i] down inside heap[0..n). O(log n).
    static void siftDown(int[] heap, int i, int n) {
        // Invariant: both subtrees of i are heaps; only heap[i] and its children can be out of order.
        while (2 * i + 1 < n) {                            // i has at least a left child
            int child = 2 * i + 1;
            if (child + 1 < n && heap[child + 1] < heap[child]) child++;   // the smaller child (left on a tie)
            if (heap[i] <= heap[child]) return;
            swap(heap, i, child);
            i = child;
        }
    }

    // Floyd's bottom-up build in O(n): the swaps are at most the sum of the node heights, n - bitCount(n).
    static void heapify(int[] heap, int n) {
        // Invariant: before handling start, every subtree rooted at an index after start is a heap.
        for (int start = n / 2 - 1; start >= 0; start--) siftDown(heap, start, n);
    }

    // Heapsort in place, O(n log n) time and O(1) extra space, not stable. With a min-heap the
    // minimum goes to the end of each round, so the array ends in descending order.
    static void heapSortDescending(int[] a) {
        heapify(a, a.length);
        for (int end = a.length - 1; end > 0; end--) {
            // Invariant: a[0..end] is a min-heap and a(end..n) holds the smallest values, descending.
            swap(a, 0, end);
            siftDown(a, 0, end);
        }
    }

    // A growable min-heap built on the three methods above.
    static final class IntMinHeap {
        private int[] heap = new int[16];
        private int size;

        void offer(int x) {
            if (size == heap.length) heap = Arrays.copyOf(heap, 2 * size);   // amortised O(1)
            heap[size] = x;                                // the next free leaf keeps the tree complete
            siftUp(heap, size++);
        }

        int peek() {
            if (size == 0) throw new NoSuchElementException("empty heap");
            return heap[0];
        }

        int poll() {
            int min = peek();
            heap[0] = heap[--size];                        // the last leaf fills the root
            siftDown(heap, 0, size);
            return min;
        }

        int size() {
            return size;
        }

        boolean isEmpty() {
            return size == 0;
        }
    }

    private static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
