// Mirror of the heap/insert engine (src/app/widgets/heap.js): min-heap inserts with sift-up on
// an int array. The rule is java.util.PriorityQueue's (siftUpComparable): stop as soon as the
// parent is <= the new value, so equal values never swap. PriorityQueue moves a hole instead of
// swapping, which ends in the same array; the hidden check after the run proves it on every
// input by comparing with PriorityQueue.toArray().
// Check: node tools/verify-widgets.mjs --only heap/insert
import java.util.*;

class Insert {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            int[] values = in.ints("values");
            check(insertAll(values), values);
        });
    }

    /** Throws unless the heap array equals java.util.PriorityQueue's after the same offers. */
    static void check(int[] heap, int[] values) {
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        for (int v : values) pq.offer(v);
        Object[] real = pq.toArray();
        for (int i = 0; i < real.length; i++) {
            if ((Integer) real[i] != heap[i]) throw new IllegalStateException("differs from PriorityQueue at index " + i + ": " + Arrays.toString(real));
        }
    }

    // @code-start
    static int[] insertAll(int[] values) {
        int[] heap = new int[values.length];
        int size = 0;
        Steps.after("Start with an empty heap", "heap", heap, "size", size); // @step
        for (int v : values) {
            heap[size] = v;
            int i = size;
            size++;
            Steps.after("Add v at the end", "v", v, "i", i, "size", size, "heap", heap); // @step
            while (i > 0) {
                int parent = (i - 1) / 2;
                if (heap[parent] <= heap[i]) {
                    Steps.before("Sift up past bigger parents", "v", v, "i", i, "parent", parent, "size", size, "heap", heap); // @step
                    break;
                }
                swap(heap, i, parent);
                i = parent;
                Steps.after("Sift up past bigger parents", "v", v, "i", i, "parent", parent, "size", size, "heap", heap); // @step
            }
        }
        Steps.before("Return the heap", "size", size, "heap", heap); // @step
        return heap;
    }

    static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
    // @code-end
}
