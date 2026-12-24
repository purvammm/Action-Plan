// Lesson 10.3 · Fast and slow pointers. Two references walk the same list at different speeds
// (1 and 2 nodes per move) or at the same speed with a fixed gap. Nothing is modified and no
// extra memory is used. Compare nodes with ==, never their values.
class FastSlow {

    // Middle node. After k moves slow is on #k and fast on #2k. Starting fast at head gives the
    // second middle of an even list; starting it at head.next gives the first middle, which is
    // the split point for merge sort (lesson 10.4).
    static ListNode middle(ListNode head, boolean firstMiddle) {
        if (head == null) return null;
        ListNode slow = head, fast = firstMiddle ? head.next : head;
        while (fast != null && fast.next != null) {   // fast checked before fast.next
            slow = slow.next;
            fast = fast.next.next;
        }
        return slow;
    }

    // Floyd, both phases. Returns the first node of the cycle, or null if there is none.
    // Phase 1 invariant: after k moves slow has walked k nodes and fast 2k; inside the cycle the
    // gap from fast forwards to slow shrinks by exactly one per move, so they must meet.
    // Phase 2 invariant: p (from the head) and slow (from the meeting point) are the same number
    // of moves, mu, away from the cycle's first node.
    static ListNode cycleStart(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;                         // move first, then compare: both start equal
            fast = fast.next.next;
            if (slow == fast) {                       // same node object
                ListNode p = head;
                while (p != slow) {                   // compare before moving: mu may be 0
                    p = p.next;
                    slow = slow.next;
                }
                return p;                             // what varies: return true, the node, or the length
            }
        }
        return null;                                  // fast fell off the end: no cycle
    }

    // Length of the cycle that contains node m (for example the meeting point).
    static int cycleLength(ListNode m) {
        int length = 1;
        for (ListNode q = m.next; q != m; q = q.next) length++;
        return length;
    }

    // Remove the nth node from the end (1 <= n <= length) in one pass.
    // Invariant: after the first loop lead is exactly n nodes ahead of trail; the second loop
    // keeps that gap, so when lead is the last node trail is just before the target.
    static ListNode removeNthFromEnd(ListNode head, int n) {
        ListNode dummy = new ListNode(0, head), lead = dummy, trail = dummy;
        for (int i = 0; i < n; i++) lead = lead.next;
        while (lead.next != null) {
            lead = lead.next;
            trail = trail.next;
        }
        trail.next = trail.next.next;
        return dummy.next;
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
