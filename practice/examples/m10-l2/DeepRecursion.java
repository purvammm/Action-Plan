// Lesson 10.2 · How long a list can the recursive reversal take on the default thread stack?
// The answer depends on the JVM, the stack size (-Xss) and whether the method has been compiled
// by the JIT, so treat it as an estimate. Run: java --source 21 DeepRecursion.java
public class DeepRecursion {
    static ListNode reverseRecursive(ListNode head) {
        if (head == null || head.next == null) return head;
        ListNode newHead = reverseRecursive(head.next);
        head.next.next = head;
        head.next = null;
        return newHead;
    }

    static ListNode reverseIterative(ListNode head) {
        ListNode prev = null, curr = head;
        while (curr != null) {
            ListNode next = curr.next;
            curr.next = prev;
            prev = curr;
            curr = next;
        }
        return prev;
    }

    public static void main(String[] args) {
        for (int n : new int[]{1_000, 10_000, 100_000, 1_000_000}) {
            ListNode head = null;
            for (int i = n; i >= 1; i--) head = new ListNode(i, head);
            String recursive;
            try {
                recursive = "new head " + reverseRecursive(head).val;
            } catch (StackOverflowError e) {
                recursive = "StackOverflowError";
            }
            head = null;
            for (int i = n; i >= 1; i--) head = new ListNode(i, head);
            System.out.printf("n = %,9d: recursive %-20s iterative new head %d%n", n, recursive, reverseIterative(head).val);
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
