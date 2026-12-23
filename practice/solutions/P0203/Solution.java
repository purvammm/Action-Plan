class Solution {
    public ListNode removeElements(ListNode head, int val) {
        ListNode dummy = new ListNode(0, head);   // a node before the head, so the head is no special case
        ListNode prev = dummy;
        // Invariant: the nodes from dummy.next to prev are kept and checked (none has value val),
        // and prev.next is the first node not checked yet.
        while (prev.next != null) {
            int seen = prev.next.val; String at = prev == dummy ? "dummy" : String.valueOf(prev.val); // @trace
            if (prev.next.val == val) {
                prev.next = prev.next.next;       // unlink it; the node that slides in is still unchecked
            } else {
                prev = prev.next;                 // keep it and move on
            }
            Trace.row("prev", at, "prev.next", seen, "action", seen == val ? "unlink" : "keep", "list", dummy.next); // @trace
        }
        return dummy.next;                        // the old head may have been removed
    }
}
