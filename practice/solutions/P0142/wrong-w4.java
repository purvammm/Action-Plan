// Wrong version w4 of P0142: Marking visited nodes by overwriting their values (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode detectCycle(ListNode head) {
        final int MARK = Integer.MIN_VALUE;          // a value no node can hold
        for (ListNode node = head; node != null; node = node.next) {
            if (node.val == MARK) return node;       // seen before: the start
            node.val = MARK;                         // changes the caller's list
        }
        return null;
    }
}
