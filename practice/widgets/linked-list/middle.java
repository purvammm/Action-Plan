// Mirror of the linked-list/middle engine (src/app/widgets/linked-list.js): the middle node with
// slow and fast pointers (LeetCode 876; the second middle when the length is even). Pointers are
// recorded as the index of their node, or null. The loop check is recorded at the top of the
// body, so its step belongs to the while line.
// Check: node tools/verify-widgets.mjs --only linked-list/middle
import java.util.*;

class Middle {
    static final class ListNode {
        int val;
        ListNode next;
        final int index;
        ListNode(int val, int index) { this.val = val; this.index = index; }
    }

    static ListNode build(int[] values) {
        ListNode head = null;
        for (int i = values.length - 1; i >= 0; i--) {
            ListNode node = new ListNode(values[i], i);
            node.next = head;
            head = node;
        }
        return head;
    }

    static Integer idx(ListNode p) { return p == null ? null : p.index; }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> middleNode(build(in.ints("list"))));
    }

    // @code-start
    static ListNode middleNode(ListNode head) {
        ListNode slow = head, fast = head;
        Steps.after("Start both at the head", "slow", idx(slow), "fast", idx(fast)); // @step
        while (fast != null && fast.next != null) {
            Steps.after("Check the loop condition", "slow", idx(slow), "fast", idx(fast)); // @step
            slow = slow.next;
            fast = fast.next.next;
            Steps.after("Move slow 1 and fast 2", "slow", idx(slow), "fast", idx(fast)); // @step
        }
        Steps.before("Check the loop condition", "slow", idx(slow), "fast", idx(fast)); // @step
        return slow;
    }
    // @code-end
}
