// AssertDemo.java · an invariant written as an assert statement. Java skips assert statements unless
// the JVM runs with -ea, so the same program is run twice:
//   java --source 21 AssertDemo.java        (assertions off: the bug goes unnoticed)
//   java -ea --source 21 AssertDemo.java    (assertions on: it stops at the first operation that breaks the heap)
// The heap has a planted bug: sift-down compares a parent with its left child only.
// Questions: te-assertions.
import java.util.*;

public class AssertDemo {
    static int[] heap = new int[64];
    static int size = 0, checks = 0;

    static boolean isHeap() {
        checks++;
        for (int i = 1; i < size; i++) if (heap[(i - 1) / 2] > heap[i]) return false;
        return true;
    }
    static void offer(int x) {
        int i = size++; heap[i] = x;
        while (i > 0 && heap[(i - 1) / 2] > heap[i]) { int p = (i - 1) / 2; int t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; }
    }
    static int poll() {
        int top = heap[0]; heap[0] = heap[--size]; int i = 0;
        while (2 * i + 1 < size) {
            int c = 2 * i + 1;                                     // bug: never looks at the right child 2i + 2
            if (heap[c] >= heap[i]) break;
            int t = heap[c]; heap[c] = heap[i]; heap[i] = t; i = c;
        }
        return top;
    }

    public static void main(String[] args) {
        int[] fares = {40, 10, 30, 20, 50, 15, 35, 25};
        List<Integer> out = new ArrayList<>();
        int op = 0;
        try {
            for (int f : fares) { offer(f); op++; assert isHeap() : "heap order broken after operation " + op + " (offer " + f + "): " + Arrays.toString(Arrays.copyOf(heap, size)); }
            while (size > 0) { int x = poll(); op++; out.add(x); assert isHeap() : "heap order broken after operation " + op + " (poll returned " + x + "): " + Arrays.toString(Arrays.copyOf(heap, size)); }
            System.out.println("polled in order: " + out + " (should be ascending); isHeap() evaluated " + checks + " times");
        } catch (AssertionError e) {
            System.out.println("AssertionError: " + e.getMessage() + "; polled so far " + out + "; isHeap() evaluated " + checks + " times");
        }
    }
}
