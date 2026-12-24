// Lesson 10.1 · Nodes and references. A list changes only when you assign to a node's next (or
// prev) field; moving a reference variable such as p = p.next changes nothing. Draw the boxes
// and arrows first, number the links that change, then write one assignment per numbered arrow.
class ListSurgery {

    // Build a list behind a dummy head.
    // Invariant: dummy.next .. tail is the list built so far, in order, and tail.next == null.
    static ListNode build(int[] values) {
        ListNode dummy = new ListNode(), tail = dummy;
        for (int v : values) {
            tail.next = new ListNode(v);      // link the new node after the last one
            tail = tail.next;                 // then move tail onto it
        }
        return dummy.next;
    }

    // Print at most limit values, so that a list that loops back on itself still prints.
    static String show(ListNode head, int limit) {
        StringBuilder sb = new StringBuilder("[");
        int printed = 0;
        for (ListNode p = head; p != null; p = p.next) {
            if (printed == limit) return sb.append(", ...]").toString();
            sb.append(printed++ > 0 ? ", " : "").append(p.val);
        }
        return sb.append("]").toString();
    }

    // Insert x just after p. x takes over p's old link before p lets go of it.
    static void insertAfter(ListNode p, ListNode x) {
        x.next = p.next;
        p.next = x;
    }

    // Unlink the node after p (p.next must not be null). Nothing frees it: once no reference
    // reaches it, the garbage collector reclaims it.
    static void removeAfter(ListNode p) {
        p.next = p.next.next;
    }

    // Remove the node at position k (0 = the head). The dummy gives the head a predecessor.
    // Invariant of the walk: after i steps, prev is the node before position i.
    static ListNode removeAt(ListNode head, int k) {
        ListNode dummy = new ListNode(0, head);
        ListNode prev = dummy;
        for (int i = 0; i < k; i++) prev = prev.next;
        prev.next = prev.next.next;
        return dummy.next;                    // what varies: the head may have changed, so never return head
    }

    // ------------------------------------------------------------ doubly linked, two sentinels
    // head and tail sentinels are always present, so every real node has a prev and a next and
    // no operation needs a null check. Create them once: head.next = tail; tail.prev = head.
    static final class DNode {
        int val;
        DNode prev, next;
        DNode(int val) { this.val = val; }
    }

    // Link x between p and p.next: four assignments, x's own two first.
    static void linkAfter(DNode p, DNode x) {
        x.prev = p;
        x.next = p.next;
        p.next.prev = x;
        p.next = x;
    }

    // Unlink x: its neighbours point at each other. O(1), because x knows its predecessor.
    static void unlink(DNode x) {
        x.prev.next = x.next;
        x.next.prev = x.prev;
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
