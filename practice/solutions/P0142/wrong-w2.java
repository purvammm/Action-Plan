// Wrong version w2 of P0142: Moving before the first comparison in phase 2 (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode detectCycle(ListNode head) {
        ListNode slow = head, fast = head;
        // Phase 1 invariant: after k moves slow is k nodes from the head and fast 2k; inside
        // the cycle the gap from fast forward to slow shrinks by one node per move.
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            if (slow == fast) {
                // Phase 2 invariant: p (from the head) and slow (from the meeting point) are
                // the same number of steps, a, away from the first node of the cycle.
                ListNode p = head;
                do {
                    p = p.next;
                    slow = slow.next;
                } while (p != slow);                // moves before the first comparison
                return p;
            }
        }
        return null;                               // fast reached the end: no cycle
    }
}
