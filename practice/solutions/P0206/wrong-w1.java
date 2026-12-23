// Wrong version w1 of P0206: Overwriting next before saving it (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode reverseList(ListNode head) {
        ListNode prev = null, curr = head;
        // Invariant: prev heads the part already reversed (the nodes before curr, now pointing
        // backwards), and curr heads the part not yet reversed, still in its original order.
        while (curr != null) {
            curr.next = prev;            // overwritten first ...
            ListNode next = curr.next;   // ... so this is prev, not the rest
            prev = curr;                 // the reversed part grows by one node
            curr = next;                 // move on to the rest
        }
        return prev;                     // curr is null here; prev is the old tail, the new head
    }
}
