class Solution {
    public ListNode reverseBetween(ListNode head, int left, int right) {
        ListNode dummy = new ListNode(0, head);   // left = 1 then needs no special case
        ListNode before = dummy;
        for (int i = 1; i < left; i++) before = before.next;   // before = the node at position left - 1

        // Reverse positions left..right with the three-pointer loop from LeetCode 206.
        ListNode prev = null, curr = before.next;
        // Invariant: prev heads the reversed part of the piece, curr is the next node to reverse,
        // and before.next is still the old first node of the piece (it will become the piece's last).
        for (int i = left; i <= right; i++) {
            ListNode next = curr.next;
            curr.next = prev;
            prev = curr;
            curr = next;
            Trace.row("step", "reverse position " + i, "prev (reversed piece)", prev, "curr (rest)", curr, "list from the head", dummy.next); // @trace
        }
        // Reconnect both ends of the reversed piece.
        before.next.next = curr;                 // the old first node of the piece now points at the rest
        before.next = prev;                      // the node before the piece points at its new first node
        Trace.row("step", "reconnect", "prev (reversed piece)", prev, "curr (rest)", curr, "list from the head", dummy.next); // @trace
        return dummy.next;
    }
}
