// Lesson 10.2 · A Rail Saathi train's return run visits the same stations in reverse order, so its
// route list is the outward list reversed in place: no new nodes. Run: java --source 21 ReturnJourney.java
public class ReturnJourney {
    static final String[] NAME = {"Mumbai", "Kalyan", "Nashik", "Bhusawal", "Akola", "Nagpur"};

    public static void main(String[] args) {
        ListNode outward = build(0, 1, 2, 3, 4, 5);
        ListNode firstStop = outward;
        System.out.println("outward: " + names(outward));
        ListNode back = reverse(outward);
        System.out.println("return:  " + names(back));
        System.out.println(NAME[firstStop.val] + " was the head; now its next is " + (firstStop.next == null ? "null" : NAME[firstStop.next.val]));
        System.out.println("reversed again, recursively: " + names(reverseRecursive(back)));
    }

    static ListNode reverse(ListNode head) {
        ListNode prev = null, curr = head;
        // Invariant: prev heads the reversed part (the nodes passed so far, now pointing backwards),
        // curr heads the untouched rest, and no link joins the two parts.
        while (curr != null) {
            ListNode next = curr.next;   // save the rest before the link is overwritten
            curr.next = prev;            // turn one link around
            prev = curr;                 // the reversed part grows by one node
            curr = next;                 // the rest shrinks by one node
            System.out.printf("  prev = %-52s curr = %s%n", names(prev), names(curr));
        }
        return prev;
    }

    static ListNode reverseRecursive(ListNode head) {
        if (head == null || head.next == null) return head;   // zero or one node: already reversed
        ListNode newHead = reverseRecursive(head.next);       // trust it: the rest is reversed, and head.next is its last node
        head.next.next = head;                                // hang head after that last node
        head.next = null;                                     // head is the new end
        return newHead;
    }

    static ListNode build(int... ids) {
        ListNode dummy = new ListNode(), tail = dummy;
        for (int id : ids) tail = tail.next = new ListNode(id);
        return dummy.next;
    }

    static String names(ListNode head) {
        if (head == null) return "null";
        StringBuilder sb = new StringBuilder();
        for (ListNode p = head; p != null; p = p.next) sb.append(sb.length() > 0 ? " > " : "").append(NAME[p.val]);
        return sb.toString();
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
