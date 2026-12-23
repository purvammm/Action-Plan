class Solution {
    public ListNode removeNthFromEnd(ListNode head, int n) {
        ListNode dummy = new ListNode(0, head);   // removing the head needs a node before it
        ListNode lead = dummy, trail = dummy;
        for (int i = 0; i < n; i++) {
            lead = lead.next;                     // open a gap of n nodes
            Trace.row("phase", "open the gap", "lead", lead.val, "trail", trail == dummy ? "dummy" : String.valueOf(trail.val)); // @trace
        }
        // Invariant: lead is exactly n nodes ahead of trail.
        while (lead.next != null) {
            lead = lead.next;
            trail = trail.next;
            Trace.row("phase", "walk together", "lead", lead.val, "trail", trail == dummy ? "dummy" : String.valueOf(trail.val)); // @trace
        }
        // lead is the last node, so trail is n + 1 nodes from the end: just before the target.
        trail.next = trail.next.next;
        return dummy.next;
    }
}
