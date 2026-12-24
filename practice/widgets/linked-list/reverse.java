// Mirror of the linked-list/reverse engine (src/app/widgets/linked-list.js): iterative reversal
// with prev, curr and next (LeetCode 206), as in the reference solution of P0206.
// Each pointer is recorded as the list that starts at its node (null for null), so the
// verifier checks every link: after k turns, prev is the reversed part and curr the rest.
// Check: node tools/verify-widgets.mjs --only linked-list/reverse
import java.util.*;

class Reverse {
    static final class ListNode {
        int val;
        ListNode next;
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

    /** The values from p to the end of its list; null when p is null. */
    static List<Integer> chain(ListNode p) {
        if (p == null) return null;
        List<Integer> out = new ArrayList<>();
        for (ListNode q = p; q != null; q = q.next) out.add(q.val);
        return out;
    }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> reverseList(build(in.ints("list"))));
    }

    // @code-start
    static ListNode reverseList(ListNode head) {
        ListNode prev = null, curr = head;
        Steps.after("Set up the pointers", "head", chain(head), "prev", chain(prev), "curr", chain(curr)); // @step
        while (curr != null) {
            ListNode next = curr.next;
            Steps.after("Save the rest", "head", chain(head), "prev", chain(prev), "curr", chain(curr), "next", chain(next)); // @step
            curr.next = prev;
            Steps.after("Turn the link around", "head", chain(head), "prev", chain(prev), "curr", chain(curr), "next", chain(next)); // @step
            prev = curr;
            curr = next;
            Steps.after("Move both pointers", "head", chain(head), "prev", chain(prev), "curr", chain(curr), "next", chain(next)); // @step
        }
        Steps.before("Return the new head", "head", chain(head), "prev", chain(prev), "curr", chain(curr)); // @step
        return prev;
    }
    // @code-end
}
