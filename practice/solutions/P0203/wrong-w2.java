// Wrong version w2 of P0203: Moving prev after an unlink (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode removeElements(ListNode head, int val) {
        ListNode dummy = new ListNode(0, head);   // a node before the head, so the head is no special case
        ListNode prev = dummy;
        // Invariant: the nodes from dummy.next to prev are kept and checked (none has value val),
        // and prev.next is the first node not checked yet.
        while (prev.next != null) {
            if (prev.next.val == val) {
                prev.next = prev.next.next;
            }
            prev = prev.next;                     // moves on even after an unlink
        }
        return dummy.next;                        // the old head may have been removed
    }
}
