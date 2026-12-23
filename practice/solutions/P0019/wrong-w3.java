// Wrong version w3 of P0019: Walking until lead is null (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode removeNthFromEnd(ListNode head, int n) {
        ListNode dummy = new ListNode(0, head);   // removing the head needs a node before it
        ListNode lead = dummy, trail = dummy;
        for (int i = 0; i < n; i++) {
            lead = lead.next;                     // open a gap of n nodes
        }
        // Invariant: lead is exactly n nodes ahead of trail.
        while (lead != null) {
            lead = lead.next;
            trail = trail.next;
        }
        // lead is the last node, so trail is n + 1 nodes from the end: just before the target.
        trail.next = trail.next.next;
        return dummy.next;
    }
}
