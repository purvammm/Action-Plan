// Mirror of the linked-list/merge engine (src/app/widgets/linked-list.js): merging two sorted
// lists behind a dummy head (LeetCode 21), as in the reference solution of P0021.
// list1 and list2 are recorded as the lists that start at their nodes; "merged" is what hangs
// off dummy.next before the first node that still belongs to list1 or list2 (the taken part);
// tail is "dummy" or the value of its node.
// Check: node tools/verify-widgets.mjs --only linked-list/merge
import java.util.*;

class Merge {
    static final class ListNode {
        int val;
        ListNode next;
        ListNode() { }
        ListNode(int val) { this.val = val; }
    }

    static ListNode build(int[] values) {
        ListNode head = null;
        for (int i = values.length - 1; i >= 0; i--) {
            ListNode node = new ListNode(values[i]);
            node.next = head;
            head = node;
        }
        return head;
    }

    static List<Integer> chain(ListNode p) {
        if (p == null) return null;
        List<Integer> out = new ArrayList<>();
        for (ListNode q = p; q != null; q = q.next) out.add(q.val);
        return out;
    }

    static List<Integer> taken(ListNode dummy, ListNode list1, ListNode list2) {
        List<Integer> out = new ArrayList<>();
        for (ListNode p = dummy.next; p != null && p != list1 && p != list2; p = p.next) out.add(p.val);
        return out;
    }

    static Object ref(ListNode tail, ListNode dummy) { return tail == dummy ? "dummy" : (Object) tail.val; }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> mergeTwoLists(build(in.ints("a")), build(in.ints("b"))));
    }

    // @code-start
    static ListNode mergeTwoLists(ListNode list1, ListNode list2) {
        ListNode dummy = new ListNode();
        ListNode tail = dummy;
        Steps.after("Set up the dummy head", "list1", chain(list1), "list2", chain(list2), "tail", ref(tail, dummy), "merged", taken(dummy, list1, list2)); // @step
        while (list1 != null && list2 != null) {
            if (list1.val <= list2.val) {
                tail.next = list1;
                list1 = list1.next;
                Steps.after("Take the smaller head", "list1", chain(list1), "list2", chain(list2), "tail", ref(tail, dummy), "merged", taken(dummy, list1, list2)); // @step
            } else {
                tail.next = list2;
                list2 = list2.next;
                Steps.after("Take the smaller head", "list1", chain(list1), "list2", chain(list2), "tail", ref(tail, dummy), "merged", taken(dummy, list1, list2)); // @step
            }
            tail = tail.next;
            Steps.after("Move the tail", "list1", chain(list1), "list2", chain(list2), "tail", ref(tail, dummy), "merged", taken(dummy, list1, list2)); // @step
        }
        tail.next = (list1 != null) ? list1 : list2;
        Steps.after("Attach the rest", "list1", chain(list1), "list2", chain(list2), "tail", ref(tail, dummy), "merged", chain(dummy.next)); // @step
        Steps.before("Return the merged list", "list1", chain(list1), "list2", chain(list2), "tail", ref(tail, dummy), "returns", chain(dummy.next)); // @step
        return dummy.next;
    }
    // @code-end
}
