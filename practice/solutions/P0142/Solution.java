class Solution {
    public ListNode detectCycle(ListNode head) {
        ListNode slow = head, fast = head;
        // Phase 1 invariant: after k moves slow is k nodes from the head and fast 2k; inside
        // the cycle the gap from fast forward to slow shrinks by one node per move.
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            Trace.row("phase", "1: meet", "slow", slow.val, "fast", fast == null ? "-" : fast.val, "p", "-"); // @trace
            if (slow == fast) {
                // Phase 2 invariant: p (from the head) and slow (from the meeting point) are
                // the same number of steps, a, away from the first node of the cycle.
                ListNode p = head;
                Trace.row("phase", "2: find the start", "slow", slow.val, "fast", "-", "p", p.val); // @trace
                while (p != slow) {                // compare first: if a = 0 they already agree
                    p = p.next;
                    slow = slow.next;
                    Trace.row("phase", "2: find the start", "slow", slow.val, "fast", "-", "p", p.val); // @trace
                }
                return p;
            }
        }
        return null;                               // fast reached the end: no cycle
    }
}
