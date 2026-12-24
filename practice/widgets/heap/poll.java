// Mirror of the heap/poll engine (src/app/widgets/heap.js): removing the minimum of a min-heap
// with sift-down. The rule is java.util.PriorityQueue's (poll, siftDownComparable): the last
// value moves to the root, then goes down to the smaller child (the left one on a tie) until it
// is <= both children. The hidden check after the run compares the remaining heap and the
// polled values with a real PriorityQueue built from the same array.
// Check: node tools/verify-widgets.mjs --only heap/poll
import java.util.*;

class Poll {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            int[] heap = in.ints("heap");
            int times = in.integer("times");
            int[] copy = heap.clone();
            int[] polled = pollTimes(heap, times);
            check(copy, times, heap, polled);
        });
    }

    /** Throws unless a PriorityQueue built from the same heap polls the same values and keeps the same array. */
    static void check(int[] start, int times, int[] heap, int[] polled) {
        List<Integer> list = new ArrayList<>();
        for (int v : start) list.add(v);
        PriorityQueue<Integer> pq = new PriorityQueue<>(list);      // heapify leaves a valid heap as it is
        for (int t = 0; t < times; t++) {
            int v = pq.poll();
            if (v != polled[t]) throw new IllegalStateException("poll " + t + " differs from PriorityQueue: " + v);
        }
        Object[] real = pq.toArray();
        for (int i = 0; i < real.length; i++) {
            if ((Integer) real[i] != heap[i]) throw new IllegalStateException("differs from PriorityQueue at index " + i + ": " + Arrays.toString(real));
        }
    }

    // @code-start
    static int[] pollTimes(int[] heap, int times) {
        int size = heap.length;
        int[] polled = new int[times];
        Steps.after("Start from a valid heap", "size", size, "heap", heap, "polled", polled); // @step
        for (int t = 0; t < times; t++) {
            polled[t] = heap[0];
            size--;
            heap[0] = heap[size];
            Steps.after("Take the root, move the last value up", "t", t, "size", size, "heap", heap, "polled", polled); // @step
            int i = 0;
            while (2 * i + 1 < size) {
                int child = 2 * i + 1;
                if (child + 1 < size && heap[child + 1] < heap[child]) {
                    child++;
                }
                if (heap[i] <= heap[child]) {
                    Steps.before("Sift down to the smaller child", "t", t, "i", i, "child", child, "size", size, "heap", heap, "polled", polled); // @step
                    break;
                }
                swap(heap, i, child);
                i = child;
                Steps.after("Sift down to the smaller child", "t", t, "i", i, "child", child, "size", size, "heap", heap, "polled", polled); // @step
            }
        }
        Steps.before("Return the polled values", "size", size, "heap", heap, "polled", polled); // @step
        return polled;
    }

    static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
    // @code-end
}
