import java.util.ArrayDeque;
import java.util.LinkedList;
import java.util.Stack;
import java.util.function.Supplier;

// Lesson 11.1: the same work on ArrayDeque, Stack, LinkedList and plain int arrays. The values are
// boxed once before any timing, so the times measure the structures, not Integer.valueOf. Each case
// runs 7 rounds; the first 2 warm up the JIT and the best of the other 5 is printed. Times differ
// between machines, runs and garbage collectors: compare the ratios inside one run.
// Run:  java --source 21 DequeTiming.java
// Then: java -XX:+UseParallelGC --source 21 DequeTiming.java   (another collector, other ratios)
// And:  java -Xmx256m --source 21 DequeTiming.java              (a small heap, as in a container)
public class DequeTiming {
    static final int N = 2_000_000;
    static final Integer[] BOXED = new Integer[N];

    // 1. Deep stack: push n items, then pop them all (a DFS down a long path, deeply nested input).
    static long deepArrayDeque() {
        ArrayDeque<Integer> s = new ArrayDeque<>();
        for (Integer x : BOXED) s.push(x);
        long check = 0;
        while (!s.isEmpty()) check += s.pop();
        return check;
    }

    static long deepStack() {
        Stack<Integer> s = new Stack<>();
        for (Integer x : BOXED) s.push(x);
        long check = 0;
        while (!s.isEmpty()) check += s.pop();
        return check;
    }

    static long deepLinkedList() {
        LinkedList<Integer> s = new LinkedList<>();
        for (Integer x : BOXED) s.push(x);
        long check = 0;
        while (!s.isEmpty()) check += s.pop();
        return check;
    }

    static long deepIntArray() {
        int[] s = new int[16];
        int size = 0;                                   // s[0..size) holds the items, top at size - 1
        for (int i = 0; i < N; i++) {
            if (size == s.length) s = java.util.Arrays.copyOf(s, 2 * size);
            s[size++] = i;
        }
        long check = 0;
        while (size > 0) check += s[--size];
        return check;
    }

    // 2. Rolling queue: n items pass through while about 1000 wait (the shape of a BFS).
    static long rollingArrayDeque() {
        ArrayDeque<Integer> q = new ArrayDeque<>();
        long check = 0;
        for (Integer x : BOXED) {
            q.offer(x);
            if (q.size() > 1000) check += q.poll();
        }
        while (!q.isEmpty()) check += q.poll();
        return check;
    }

    static long rollingLinkedList() {
        LinkedList<Integer> q = new LinkedList<>();
        long check = 0;
        for (Integer x : BOXED) {
            q.offer(x);
            if (q.size() > 1000) check += q.poll();
        }
        while (!q.isEmpty()) check += q.poll();
        return check;
    }

    static long rollingIntRing() {
        int[] ring = new int[1024];                     // items: ring[head], ring[(head + 1) % 1024], ...
        int head = 0, size = 0;
        long check = 0;
        for (int i = 0; i < N; i++) {
            ring[(head + size) % ring.length] = i;
            size++;
            if (size > 1000) { check += ring[head]; head = (head + 1) % ring.length; size--; }
        }
        while (size > 0) { check += ring[head]; head = (head + 1) % ring.length; size--; }
        return check;
    }

    // 3. Iteration over n items that are already stored.
    static final ArrayDeque<Integer> FULL_DEQUE = new ArrayDeque<>();
    static final LinkedList<Integer> FULL_LIST = new LinkedList<>();

    static long iterate(Iterable<Integer> items) {
        long check = 0;
        for (Integer x : items) check += x;
        return check;
    }

    interface Work { long run(); }

    static void time(String label, Work w) {
        long best = Long.MAX_VALUE, check = 0;
        for (int round = 0; round < 7; round++) {
            long t0 = System.nanoTime();
            check = w.run();
            long t = System.nanoTime() - t0;
            if (round >= 2) best = Math.min(best, t);
        }
        System.out.printf("  %-22s %6.1f ms   (check %d)%n", label, best / 1e6, check);
    }

    // 4. Heap bytes per item while n items are held, measured after full collections (approximate).
    static long used() {
        Runtime rt = Runtime.getRuntime();
        for (int i = 0; i < 3; i++) System.gc();
        return rt.totalMemory() - rt.freeMemory();
    }

    static void memory(String label, Supplier<Object> fill) {
        long before = used();
        Object keep = fill.get();
        long after = used();
        System.out.printf("  %-22s %5.1f bytes per item%n", label, (after - before) / (double) N);
        if (keep.hashCode() == 42) System.out.println();   // keeps the structure alive until here
    }

    public static void main(String[] args) {
        for (int i = 0; i < N; i++) BOXED[i] = i;      // boxed once, outside every timing
        for (Integer x : BOXED) { FULL_DEQUE.add(x); FULL_LIST.add(x); }
        System.out.println("Java " + System.getProperty("java.version") + ", n = " + N);
        System.out.println("1. deep stack: push n, then pop n");
        time("ArrayDeque<Integer>", DequeTiming::deepArrayDeque);
        time("Stack<Integer>", DequeTiming::deepStack);
        time("LinkedList<Integer>", DequeTiming::deepLinkedList);
        time("int[] that doubles", DequeTiming::deepIntArray);
        System.out.println("2. rolling queue: n pass through, about 1000 wait");
        time("ArrayDeque<Integer>", DequeTiming::rollingArrayDeque);
        time("LinkedList<Integer>", DequeTiming::rollingLinkedList);
        time("int[] ring buffer", DequeTiming::rollingIntRing);
        System.out.println("3. iterate over n stored items");
        time("ArrayDeque<Integer>", () -> iterate(FULL_DEQUE));
        time("LinkedList<Integer>", () -> iterate(FULL_LIST));
        System.out.println("4. memory while n items are held (the Integer objects not counted)");
        memory("ArrayDeque<Integer>", () -> { ArrayDeque<Integer> d = new ArrayDeque<>(); for (Integer x : BOXED) d.push(x); return d; });
        memory("Stack<Integer>", () -> { Stack<Integer> s = new Stack<>(); for (Integer x : BOXED) s.push(x); return s; });
        memory("LinkedList<Integer>", () -> { LinkedList<Integer> l = new LinkedList<>(); for (Integer x : BOXED) l.push(x); return l; });
    }
}
