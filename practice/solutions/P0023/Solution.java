import java.util.*;

class Solution {
    public ListNode mergeKLists(ListNode[] lists) {
        PriorityQueue<ListNode> fronts = new PriorityQueue<>(Comparator.comparingInt(node -> node.val));
        for (ListNode head : lists) if (head != null) fronts.offer(head);   // an empty list has no front
        ListNode dummy = new ListNode(), tail = dummy;
        // Invariant: dummy.next .. tail is the sorted merge of every node taken so far, and the heap
        // holds the first untaken node of each list that still has nodes (so at most k nodes).
        while (!fronts.isEmpty()) {
            ListNode smallest = fronts.poll();                // the smallest untaken node of all
            tail.next = smallest;
            tail = smallest;
            if (smallest.next != null) fronts.offer(smallest.next);   // that list's new front
            { ListNode end = tail.next; Trace.row("took", smallest.val, "offered", end == null ? null : end.val, "heap fronts", fronts.stream().map(x -> x.val).sorted().toList(), "merged so far", java.util.stream.Stream.iterate(dummy.next, x -> x != end, x -> x.next).map(x -> x.val).toList()); } // @trace
        }
        return dummy.next;
    }
}
