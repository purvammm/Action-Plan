// HeapInternals.java · PriorityQueue in JDK 21 and a hand-written binary heap: array order against
// poll order, what remove(Object) costs, what changing a key inside the heap does, lazy deletion,
// the comparisons of heapify against n offers, the swap bound n - bitCount(n), and a running
// median with two heaps checked against sorting.
// Questions: int-priorityqueue, int-heap-build, int-two-heaps-median.
// Run: java --source 21 HeapInternals.java
import java.util.*;

public class HeapInternals {
    static long compares, equalsCalls;
    // A train delay record that counts the comparisons and equals calls made on it.
    static final class Delay implements Comparable<Delay> {
        final String train; int minutes;
        Delay(String train, int minutes) { this.train = train; this.minutes = minutes; }
        public int compareTo(Delay o) { compares++; return Integer.compare(minutes, o.minutes); }
        @Override public boolean equals(Object o) { equalsCalls++; return o instanceof Delay d && d.train.equals(train); }
        @Override public int hashCode() { return train.hashCode(); }
        @Override public String toString() { return train + ":" + minutes; }
    }

    // Min-heap of ints with swap counting.
    static long swaps;
    static void siftDown(int[] h, int i, int n) {
        while (2 * i + 1 < n) {
            int c = 2 * i + 1;
            if (c + 1 < n && h[c + 1] < h[c]) c++;
            if (h[i] <= h[c]) return;
            int t = h[i]; h[i] = h[c]; h[c] = t; swaps++;
            i = c;
        }
    }
    static void siftUp(int[] h, int i) {
        while (i > 0 && h[(i - 1) / 2] > h[i]) { int p = (i - 1) / 2; int t = h[i]; h[i] = h[p]; h[p] = t; swaps++; i = p; }
    }

    public static void main(String[] args) {
        // Array order is the heap layout; only poll gives priority order.
        PriorityQueue<Integer> pq = new PriorityQueue<>(List.of(5, 1, 4, 2, 3));
        StringBuilder polled = new StringBuilder();
        PriorityQueue<Integer> copy = new PriorityQueue<>(pq);
        while (!copy.isEmpty()) polled.append(copy.poll()).append(' ');
        System.out.println("new PriorityQueue<>(List.of(5, 1, 4, 2, 3)) prints " + pq + "; polls " + polled.toString().trim());

        // remove(Object) finds the element with a linear scan of equals calls.
        int n = 100_000;
        PriorityQueue<Delay> delays = new PriorityQueue<>();
        List<Delay> all = new ArrayList<>();
        for (int i = 0; i < n; i++) { Delay x = new Delay("T" + i, (i * 7919) % 1000); all.add(x); delays.offer(x); }
        equalsCalls = 0;
        boolean removed = delays.remove(new Delay("absent", 0));
        System.out.println("remove(Object) of a delay that is not there, " + n + " in the heap: " + equalsCalls + " equals calls, removed " + removed);

        // Changing a key inside the heap breaks the order: nothing sifts.
        PriorityQueue<Delay> board = new PriorityQueue<>();
        Delay first = new Delay("4300", 10), second = new Delay("5100", 20), third = new Delay("6200", 30);
        board.addAll(List.of(first, second, third));
        first.minutes = 90;                                   // mutated while inside
        System.out.println("after changing 4300 from 10 to 90 inside the heap, poll() returns " + board.poll());

        // Lazy deletion: push the new priority, remember the current one, skip stale entries on poll.
        Map<String, Integer> current = new HashMap<>();
        PriorityQueue<Object[]> lazy = new PriorityQueue<>(Comparator.comparingInt((Object[] e) -> (Integer) e[1]));
        String[][] updates = { {"4300", "10"}, {"5100", "20"}, {"6200", "30"}, {"4300", "90"}, {"5100", "5"}, {"6200", "40"} };
        for (String[] u : updates) { int m = Integer.parseInt(u[1]); current.put(u[0], m); lazy.offer(new Object[]{u[0], m}); }
        StringBuilder order = new StringBuilder();
        int stale = 0;
        while (!lazy.isEmpty()) {
            Object[] top = lazy.poll();
            if (!current.get((String) top[0]).equals(top[1])) { stale++; continue; }
            order.append(top[0]).append(':').append(top[1]).append(' ');
        }
        System.out.println("lazy deletion after 6 updates of 3 trains: " + order.toString().trim() + " (" + stale + " stale entries skipped)");

        // Building from a collection heapifies: compare the comparisons with n separate offers.
        int big = 1 << 20;
        List<Delay> desc = new ArrayList<>();
        for (int i = big; i > 0; i--) desc.add(new Delay("D" + i, i));
        compares = 0;
        new PriorityQueue<>(desc);
        long heapifyCompares = compares;
        compares = 0;
        PriorityQueue<Delay> one = new PriorityQueue<>();
        for (Delay x : desc) one.offer(x);
        System.out.printf("2^20 decreasing keys: new PriorityQueue<>(list) %d compareTo calls (%.2f per key), %d offers %d calls (%.2f per key)%n",
            heapifyCompares, heapifyCompares / (double) big, big, compares, compares / (double) big);

        // Hand-written heap: swaps of Floyd's heapify never exceed n - bitCount(n).
        int[] h = new int[big];
        for (int i = 0; i < big; i++) h[i] = big - i;
        swaps = 0;
        for (int i = big / 2 - 1; i >= 0; i--) siftDown(h, i, big);
        long floyd = swaps;
        int[] g = new int[big];
        swaps = 0;
        for (int i = 0; i < big; i++) { g[i] = big - i; siftUp(g, i); }
        System.out.println("hand-written heap, 2^20 decreasing keys: heapify " + floyd + " swaps (bound n - bitCount(n) = " + (big - Integer.bitCount(big)) + "), one-by-one " + swaps + " swaps");
        boolean boundHolds = true;
        Random rnd = new Random(1);
        for (int m = 1; m <= 3000; m++) {
            int[] r = new int[m];
            for (int i = 0; i < m; i++) r[i] = m - i;                     // decreasing: the most swaps
            swaps = 0;
            for (int i = m / 2 - 1; i >= 0; i--) siftDown(r, i, m);
            if (swaps > m - Integer.bitCount(m)) boundHolds = false;
            for (int i = 0; i < m; i++) r[i] = rnd.nextInt(100);
            swaps = 0;
            for (int i = m / 2 - 1; i >= 0; i--) siftDown(r, i, m);
            if (swaps > m - Integer.bitCount(m)) boundHolds = false;
        }
        System.out.println("swaps <= n - bitCount(n) for every n up to 3000, decreasing and random: " + boundHolds);
        boolean heightsOk = true;
        for (int m = 1; m <= 3000; m++) {
            long sum = 0;
            for (int i = 0; i < m; i++) { int ht = 0; for (int c = 2 * i + 1; c < m; c = 2 * c + 1) ht++; sum += ht; }   // height = length of the leftmost path down
            if (sum != m - Integer.bitCount(m)) heightsOk = false;
        }
        System.out.println("the heights of all nodes of a complete binary tree add up to n - bitCount(n) for every n up to 3000: " + heightsOk);

        // Running median: a max-heap for the lower half, a min-heap for the upper half.
        PriorityQueue<Integer> lower = new PriorityQueue<>(Comparator.reverseOrder()), upper = new PriorityQueue<>();
        List<Integer> seen = new ArrayList<>();
        boolean agree = true;
        Random r2 = new Random(42);
        for (int i = 0; i < 2000; i++) {
            int x = r2.nextInt(1000);
            seen.add(x);
            if (lower.isEmpty() || x <= lower.peek()) lower.offer(x); else upper.offer(x);
            if (lower.size() > upper.size() + 1) upper.offer(lower.poll());
            else if (upper.size() > lower.size()) lower.offer(upper.poll());
            double median = lower.size() > upper.size() ? lower.peek() : (lower.peek() + (double) upper.peek()) / 2;
            List<Integer> sorted = new ArrayList<>(seen);
            Collections.sort(sorted);
            int k = sorted.size();
            double want = k % 2 == 1 ? sorted.get(k / 2) : (sorted.get(k / 2 - 1) + (double) sorted.get(k / 2)) / 2;
            if (median != want) agree = false;
        }
        System.out.println("two-heap running median agrees with sorting after each of 2000 values: " + agree);
    }
}
