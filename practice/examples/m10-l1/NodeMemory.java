// Lesson 10.1 · Rough heap cost of a linked list against an int[], measured as the change in used
// heap after garbage collection. The numbers depend on the JVM and its settings (compressed
// references are on by default for heaps under 32 GB), so treat them as estimates.
// Run: java -Xmx1g --source 21 NodeMemory.java
public class NodeMemory {
    static long used() {
        Runtime r = Runtime.getRuntime();
        for (int i = 0; i < 5; i++) {
            System.gc();
            try { Thread.sleep(100); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }
        return r.totalMemory() - r.freeMemory();
    }

    public static void main(String[] args) {
        int n = 1_000_000;
        long before = used();
        ListNode head = null;
        for (int i = 0; i < n; i++) head = new ListNode(i, head);
        System.out.printf("ListNode list: %.1f bytes per value%n", (used() - before) / (double) n);
        ListNode keep = head;

        before = used();
        int[] values = new int[n];
        for (int i = 0; i < n; i++) values[i] = i;
        System.out.printf("int[]:         %.1f bytes per value%n", (used() - before) / (double) n);
        if (keep.val + values[n - 1] < 0) System.out.println("unreachable");   // keeps both alive until here
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
