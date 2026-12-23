class Solution {
    public ListNode reverseList(ListNode head) {
        ListNode prev = null, curr = head;
        int step = 0; // @trace
        // Invariant: prev heads the part already reversed (the nodes before curr, now pointing
        // backwards), and curr heads the part not yet reversed, still in its original order.
        while (curr != null) {
            ListNode next = curr.next;   // save the rest before overwriting the link
            curr.next = prev;            // turn this node around
            prev = curr;                 // the reversed part grows by one node
            curr = next;                 // move on to the rest
            Trace.row("step", ++step, "prev (reversed part)", prev, "curr (rest)", curr); // @trace
        }
        return prev;                     // curr is null here; prev is the old tail, the new head
    }
}
