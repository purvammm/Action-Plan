// Lesson 10.2 · Try it: rotating right by k closes the list into a ring and must cut it again.
// Run: java --source 21 RingCut.java
public class RingCut {
    static ListNode rotateRight(ListNode head, int k, boolean cut) {
        if (head == null) return null;
        int n = 1;
        ListNode last = head;
        while (last.next != null) { last = last.next; n++; }
        k %= n;
        last.next = head;                         // close the ring
        ListNode newTail = head;
        for (int i = 0; i < n - k - 1; i++) newTail = newTail.next;
        ListNode newHead = newTail.next;
        if (cut) newTail.next = null;             // the line the buggy version forgets
        return newHead;
    }

    public static void main(String[] args) {
        System.out.println("buggy: " + show(rotateRight(build(), 2, false)));
        System.out.println("fixed: " + show(rotateRight(build(), 2, true)));
    }

    static ListNode build() {
        return new ListNode(1, new ListNode(2, new ListNode(3, new ListNode(4, new ListNode(5)))));
    }

    /** Prints at most 8 values, so that a ring still prints. */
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
