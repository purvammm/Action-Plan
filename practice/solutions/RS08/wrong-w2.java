// Wrong version w2 of RS08: Returning the old head (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode acCoachesFirst(ListNode head) {
        ListNode acDummy = new ListNode(), nonAcDummy = new ListNode();   // dummy heads, never returned
        ListNode acTail = acDummy, nonAcTail = nonAcDummy;
        // Invariant: acDummy.next .. acTail are the AC coaches passed so far and nonAcDummy.next ..
        // nonAcTail the non-AC ones, each group in its original order; cur is the first unplaced coach.
        for (ListNode cur = head; cur != null; cur = cur.next) {
            if (cur.val > 0) {
                acTail.next = cur;
                acTail = cur;
            } else {
                nonAcTail.next = cur;
                nonAcTail = cur;
            }
        }
        nonAcTail.next = null;                  // the last non-AC coach may still point at an AC coach
        acTail.next = nonAcDummy.next;          // the AC group, then the non-AC group
        return head;                           // the old first coach
    }

}
