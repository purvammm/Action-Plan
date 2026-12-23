// Wrong version w2 of P0141: Comparing values instead of nodes (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean hasCycle(ListNode head) {
        // Invariant: slow has taken k steps and fast 2k; once both are in the cycle,
        // the gap from fast forward to slow shrinks by exactly one node per move.
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {   // both checks before a double step
            slow = slow.next;
            fast = fast.next.next;
            if (slow.val == fast.val) return true;            // identity, not equal values
        }
        return false;                                 // fast fell off the end: no cycle
    }
}
