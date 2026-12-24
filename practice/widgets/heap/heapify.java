// Mirror of the heap/heapify engine (src/app/widgets/heap.js): bottom-up heap construction,
// sifting down every non-leaf from the last one (n / 2 - 1) to the root, as
// java.util.PriorityQueue.heapify does. The hidden check after the run compares the array with
// a PriorityQueue built from the same values (its constructor heapifies them the same way).
// Check: node tools/verify-widgets.mjs --only heap/heapify
import java.util.*;

class Heapify {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            int[] values = in.ints("values");
            int[] copy = values.clone();
            check(heapify(values), copy);
        });
    }

    static void check(int[] heap, int[] values) {
        List<Integer> list = new ArrayList<>();
        for (int v : values) list.add(v);
        Object[] real = new PriorityQueue<>(list).toArray();
        for (int i = 0; i < real.length; i++) {
            if ((Integer) real[i] != heap[i]) throw new IllegalStateException("differs from PriorityQueue at index " + i + ": " + Arrays.toString(real));
        }
    }

    // @code-start
    static int[] heapify(int[] heap) {
        int n = heap.length;
        Steps.after("Start from the unordered array", "n", n, "heap", heap); // @step
        for (int start = n / 2 - 1; start >= 0; start--) {
            int i = start;
            Steps.after("Pick the next non-leaf, from the bottom up", "start", start, "i", i, "heap", heap); // @step
            while (2 * i + 1 < n) {
                int child = 2 * i + 1;
                if (child + 1 < n && heap[child + 1] < heap[child]) {
                    child++;
                }
                if (heap[i] <= heap[child]) {
                    Steps.before("Sift it down to the smaller child", "start", start, "i", i, "child", child, "heap", heap); // @step
                    break;
                }
                swap(heap, i, child);
                i = child;
                Steps.after("Sift it down to the smaller child", "start", start, "i", i, "child", child, "heap", heap); // @step
            }
        }
        Steps.before("Return the heap", "n", n, "heap", heap); // @step
        return heap;
    }

    static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
    // @code-end
}
