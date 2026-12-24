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
            Trace.row("coach", cur.val, "group", cur.val > 0 ? "AC" : "non-AC", "AC group", upTo(acDummy, acTail), "non-AC group", upTo(nonAcDummy, nonAcTail)); // @trace
        }
        nonAcTail.next = null;                  // the last non-AC coach may still point at an AC coach
        acTail.next = nonAcDummy.next;          // the AC group, then the non-AC group
        return acDummy.next;
    }

    private static java.util.List<Integer> upTo(ListNode dummy, ListNode tail) { java.util.List<Integer> out = new java.util.ArrayList<>(); for (ListNode x = dummy; x != tail; ) { x = x.next; out.add(x.val); } return out; } // @trace
}
