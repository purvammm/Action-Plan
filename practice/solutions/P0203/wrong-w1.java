// Wrong version w1 of P0203: Returning head instead of dummy.next (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode removeElements(ListNode head, int val) {
        ListNode dummy = new ListNode(0, head);   // a node before the head, so the head is no special case
        ListNode prev = dummy;
        // Invariant: the nodes from dummy.next to prev are kept and checked (none has value val),
        // and prev.next is the first node not checked yet.
        while (prev.next != null) {
            if (prev.next.val == val) {
                prev.next = prev.next.next;       // unlink it; the node that slides in is still unchecked
            } else {
                prev = prev.next;                 // keep it and move on
            }
        }
        return head;                              // the old head may be gone
    }
}
