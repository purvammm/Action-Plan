// Lesson 10.1 · Try it: inserting x after p, with the two assignments in either order.
// Run: java --source 21 InsertOrder.java
public class InsertOrder {
    public static void main(String[] args) {
        ListNode head = build();
        ListNode p = head.next, x = new ListNode(9);      // p is on 2
        x.next = p.next;                                  // x points at the rest first
        p.next = x;
        System.out.println("x.next first: " + show(head));

        head = build();
        p = head.next;
        x = new ListNode(9);
        p.next = x;                                       // the only reference to 3 is overwritten
        x.next = p.next;                                  // p.next is x now, so x points at itself
        System.out.println("p.next first: " + show(head));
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
