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
            { ListNode end = tail.next; Trace.row("took", tail.val, "list1", list1, "list2", list2, "merged so far", java.util.stream.Stream.iterate(dummy.next, x -> x != end, x -> x.next).map(x -> x.val).toList()); } // @trace
        }
        tail.next = (list1 != null) ? list1 : list2;   // at most one list is left, and it is sorted
        Trace.row("took", "the rest", "list1", list1, "list2", list2, "merged so far", dummy.next); // @trace
        return dummy.next;
    }
}
