import java.util.*;

// Lesson 12.1 · A min-heap of ints built from scratch, next to java.util.PriorityQueue.
// Departure times at Itarsi Junction are 24-hour times written as ints (905 is 09:05).
public class JunctionHeap {
    public static void main(String[] args) {
        int[] departures = {1015, 905, 1200, 825, 1100, 850};
        IntMinHeap heap = new IntMinHeap();
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        for (int t : departures) {
            heap.offer(t);
            pq.offer(t);
        }
        System.out.println("my heap array:       " + Arrays.toString(heap.toArray()));
        System.out.println("PriorityQueue array: " + pq);          // toString walks the internal array
        StringJoiner next = new StringJoiner(" ");
        for (int k = 0; k < 3; k++) next.add(String.valueOf(heap.poll()));
        System.out.println("next three departures: " + next);
        System.out.println("left in my heap:     " + Arrays.toString(heap.toArray()));

        int[] fares = {990, 450, 120, 640, 300, 210, 75};            // ₹, in booking order
        int[] built = fares.clone();
        int swaps = Heaps.heapify(built);
        System.out.println("heapify:             " + Arrays.toString(built) + " after " + swaps + " swaps");
        List<Integer> list = new ArrayList<>();
        for (int f : fares) list.add(f);
        System.out.println("new PriorityQueue<>(list): " + new PriorityQueue<>(list));
        int[] sorted = fares.clone();
        Heaps.heapSortDescending(sorted);
        System.out.println("heapsort with a min-heap: " + Arrays.toString(sorted));
    }
}

// The heap order: heap[(i - 1) / 2] <= heap[i] for every 0 < i < size, so heap[0] is the minimum.
// The children of index i are 2i + 1 and 2i + 2.
class IntMinHeap {
    private int[] heap = new int[4];
    private int size;

    void offer(int x) {
        if (size == heap.length) heap = Arrays.copyOf(heap, 2 * size);   // amortised O(1) growth
        heap[size] = x;                       // the next free leaf keeps the tree complete
        Heaps.siftUp(heap, size);
        size++;
    }

    int peek() {
        if (size == 0) throw new NoSuchElementException("empty heap");
        return heap[0];
    }

    int poll() {
        int min = peek();
        size--;
        heap[0] = heap[size];                 // the last leaf fills the root
        Heaps.siftDown(heap, 0, size);
        return min;
    }

    int[] toArray() {
        return Arrays.copyOf(heap, size);
    }
}

class Heaps {
    // Moves heap[i] up while its parent is bigger. Returns the number of swaps.
    static int siftUp(int[] heap, int i) {
        int swaps = 0;
        while (i > 0) {
            int parent = (i - 1) / 2;
            if (heap[parent] <= heap[i]) break;          // equal values never move
            swap(heap, i, parent);
            i = parent;
            swaps++;
        }
        return swaps;
    }

    // Moves heap[i] down inside heap[0..n) while a child is smaller. Returns the number of swaps.
    static int siftDown(int[] heap, int i, int n) {
        int swaps = 0;
        while (2 * i + 1 < n) {
            int child = 2 * i + 1;
            if (child + 1 < n && heap[child + 1] < heap[child]) child++;   // the smaller child; left on a tie
            if (heap[i] <= heap[child]) break;
            swap(heap, i, child);
            i = child;
            swaps++;
        }
        return swaps;
    }

    // Floyd's bottom-up build: every subtree rooted after start is already a heap.
    static int heapify(int[] heap) {
        int swaps = 0;
        for (int start = heap.length / 2 - 1; start >= 0; start--) swaps += siftDown(heap, start, heap.length);
        return swaps;
    }

    // Heapsort with a min-heap: each round moves the minimum to the end, so the array ends descending.
    static void heapSortDescending(int[] a) {
        heapify(a);
        for (int end = a.length - 1; end > 0; end--) {
            swap(a, 0, end);                  // a[end..n) holds the smallest values, in descending order
            siftDown(a, 0, end);
        }
    }

    static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
