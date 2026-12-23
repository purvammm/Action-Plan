// Wrong version w2 of P0092: Forgetting to reconnect the tail of the piece (generated from the reference by tools/run-java.mjs)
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
        }
        // Reconnect both ends of the reversed piece.
        before.next = prev;                      // the node before the piece points at its new first node
        return dummy.next;
    }
}
