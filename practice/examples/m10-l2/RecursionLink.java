// Lesson 10.2 · Try it: the recursive reversal with and without head.next = null.
// Run: java --source 21 RecursionLink.java
public class RecursionLink {
    static ListNode reverse(ListNode head, boolean cut) {
        if (head == null || head.next == null) return head;
        ListNode newHead = reverse(head.next, cut);
        head.next.next = head;
        if (cut) head.next = null;
        return newHead;
    }

    public static void main(String[] args) {
        System.out.println("with head.next = null:    " + show(reverse(build(), true)));
        System.out.println("without head.next = null: " + show(reverse(build(), false)));
    }

    static ListNode build() { return new ListNode(1, new ListNode(2, new ListNode(3, new ListNode(4)))); }

    /** Prints at most 8 values, so that a list that loops back on itself still prints. */
    static String show(ListNode head) {
        StringBuilder sb = new StringBuilder("[");
        int printed = 0;
        for (ListNode q = head; q != null; q = q.next) {
            if (printed == 8) return sb.append(", ...]").toString();
            sb.append(printed++ > 0 ? ", " : "").append(q.val);
        }
        return sb.append("]").toString();
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
