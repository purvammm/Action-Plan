// Wrong version w3 of P0021: Returning the dummy itself (generated from the reference by tools/run-java.mjs)
class Solution {
    public ListNode mergeTwoLists(ListNode list1, ListNode list2) {
        ListNode dummy = new ListNode();          // the merged list hangs off dummy.next
        ListNode tail = dummy;
        // Invariant: dummy.next .. tail is the sorted merge of every node taken so far, and each of
        // those nodes is <= every node still in list1 and list2.
        while (list1 != null && list2 != null) {
            if (list1.val <= list2.val) {         // on a tie take list1 first (a stable merge)
                tail.next = list1;
                list1 = list1.next;
            } else {
                tail.next = list2;
                list2 = list2.next;
            }
            tail = tail.next;
        }
        tail.next = (list1 != null) ? list1 : list2;   // at most one list is left, and it is sorted
        return dummy;                             // includes the placeholder node
    }
}
