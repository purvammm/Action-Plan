// Wrong version w4 of RS08: Walking from the front for every AC coach (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode acCoachesFirst(ListNode head) {
        ListNode dummy = new ListNode(0, head);
        ListNode prev = dummy, cur = head;
        while (cur != null) {
            if (cur.val > 0) {
                ListNode lastAc = dummy;                       // find the end of the AC group again
                while (lastAc.next != cur && lastAc.next.val > 0) lastAc = lastAc.next;
                if (lastAc.next == cur) { prev = cur; cur = cur.next; continue; }   // already in place
                prev.next = cur.next;                          // unlink cur
                cur.next = lastAc.next;                        // and insert it after the AC group
                lastAc.next = cur;
                cur = prev.next;
            } else {
                prev = cur;
                cur = cur.next;
            }
        }
        return dummy.next;
    }
}
