// Wrong version w2 of P0206: Returning curr instead of prev (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode reverseList(ListNode head) {
        ListNode prev = null, curr = head;
        // Invariant: prev heads the part already reversed (the nodes before curr, now pointing
        // backwards), and curr heads the part not yet reversed, still in its original order.
        while (curr != null) {
            ListNode next = curr.next;   // save the rest before overwriting the link
            curr.next = prev;            // turn this node around
            prev = curr;                 // the reversed part grows by one node
            curr = next;                 // move on to the rest
        }
        return curr;                     // always null when the loop ends
    }
}
