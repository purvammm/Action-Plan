// Wrong version w3 of P0203: No dummy, and an if for the head (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode removeElements(ListNode head, int val) {
        if (head != null && head.val == val) head = head.next;   // removes only one leading match
        ListNode cur = head;
        while (cur != null && cur.next != null) {
            if (cur.next.val == val) cur.next = cur.next.next;
            else cur = cur.next;
        }
        return head;
    }
}
