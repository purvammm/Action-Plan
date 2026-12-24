import java.util.Random;

// Lesson 10.1 · Summing 2 * 10^6 ints three ways: an int[], a list whose nodes were allocated in
// order, and the same nodes linked in a shuffled order (so each step jumps somewhere else in
// memory). Timings vary by machine; compare the ratios. Run: java -Xmx1g --source 21 Locality.java
public class Locality {
    public static void main(String[] args) {
        int n = 2_000_000;
        int[] values = new int[n];
        ListNode[] nodes = new ListNode[n];
        for (int i = 0; i < n; i++) { values[i] = i % 1000; nodes[i] = new ListNode(i % 1000); }
        for (int i = 0; i + 1 < n; i++) nodes[i].next = nodes[i + 1];
        ListNode inOrder = nodes[0];

        ListNode[] shuffled = new ListNode[n];
        for (int i = 0; i < n; i++) shuffled[i] = new ListNode(i % 1000);
        Random rnd = new Random(7);
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); ListNode t = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = t; }
        for (int i = 0; i + 1 < n; i++) shuffled[i].next = shuffled[i + 1];
        ListNode jumping = shuffled[0];
        nodes = null;
        shuffled = null;

        for (int round = 1; round <= 5; round++) {
            long t0 = System.nanoTime();
            long a = 0;
            for (int v : values) a += v;
            long t1 = System.nanoTime();
            long b = 0;
            for (ListNode p = inOrder; p != null; p = p.next) b += p.val;
            long t2 = System.nanoTime();
            long c = 0;
            for (ListNode p = jumping; p != null; p = p.next) c += p.val;
            long t3 = System.nanoTime();
            System.out.printf("round %d: int[] %.1f ms, list in allocation order %.1f ms, shuffled list %.1f ms (sums %d %d %d)%n",
                round, (t1 - t0) / 1e6, (t2 - t1) / 1e6, (t3 - t2) / 1e6, a, b, c);
        }
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
