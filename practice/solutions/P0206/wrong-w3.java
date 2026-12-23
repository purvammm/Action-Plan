// Wrong version w3 of P0206: Recursion that keeps the old link (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode reverseList(ListNode head) {
        if (head == null || head.next == null) return head;
        ListNode newHead = reverseList(head.next);   // reverses everything after head
        head.next.next = head;                       // the node after head now points back to it
        return newHead;                              // missing: head.next = null
    }
}
