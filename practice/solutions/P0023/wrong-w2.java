// Wrong version w2 of P0023: Offering empty lists to the heap (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public ListNode mergeKLists(ListNode[] lists) {
        PriorityQueue<ListNode> fronts = new PriorityQueue<>(Comparator.comparingInt(node -> node.val));
        for (ListNode head : lists) fronts.offer(head);
        ListNode dummy = new ListNode(), tail = dummy;
        // Invariant: dummy.next .. tail is the sorted merge of every node taken so far, and the heap
        // holds the first untaken node of each list that still has nodes (so at most k nodes).
        while (!fronts.isEmpty()) {
            ListNode smallest = fronts.poll();                // the smallest untaken node of all
            tail.next = smallest;
            tail = smallest;
            if (smallest.next != null) fronts.offer(smallest.next);   // that list's new front
        }
        return dummy.next;
    }
}
