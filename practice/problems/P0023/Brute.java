import java.util.*;

class Brute {
    // Collect every value, sort, and build a new list: O(N log N) time, O(N) space.
    public ListNode mergeKLists(ListNode[] lists) {
        List<Integer> all = new ArrayList<>();
        for (ListNode head : lists)
            for (ListNode cur = head; cur != null; cur = cur.next) all.add(cur.val);
        Collections.sort(all);
        ListNode dummy = new ListNode(), tail = dummy;
        for (int v : all) { tail.next = new ListNode(v); tail = tail.next; }
        return dummy.next;
    }
}
