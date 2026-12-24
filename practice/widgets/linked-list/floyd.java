// Mirror of the linked-list/floyd engine (src/app/widgets/linked-list.js): Floyd's cycle
// detection and the second phase that finds where the cycle starts (LeetCode 141 and 142), as
// in the reference solution of P0142. The input list's last node links back to index pos
// (pos = -1: no cycle). Pointers are recorded as the index of their node, or null.
// Check: node tools/verify-widgets.mjs --only linked-list/floyd
import java.util.*;

class Floyd {
    static final class ListNode {
        int val;
        ListNode next;
        final int index;
        ListNode(int val, int index) { this.val = val; this.index = index; }
    }

    static ListNode build(int[] values, int pos) {
        ListNode[] nodes = new ListNode[values.length];
        for (int i = 0; i < values.length; i++) nodes[i] = new ListNode(values[i], i);
        for (int i = 0; i + 1 < values.length; i++) nodes[i].next = nodes[i + 1];
        if (pos >= 0 && values.length > 0) nodes[values.length - 1].next = nodes[pos];
        return values.length == 0 ? null : nodes[0];
    }

    static Integer idx(ListNode p) { return p == null ? null : p.index; }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> detectCycle(build(in.ints("list"), in.integer("pos"))));
    }

    // @code-start
    static ListNode detectCycle(ListNode head) {
        ListNode slow = head, fast = head;
        Steps.after("Start both at the head", "slow", idx(slow), "fast", idx(fast)); // @step
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            Steps.after("Move slow 1 and fast 2", "slow", idx(slow), "fast", idx(fast)); // @step
            if (slow == fast) {
                ListNode p = head;
                Steps.after("Meet, then restart p at the head", "slow", idx(slow), "fast", idx(fast), "p", idx(p)); // @step
                while (p != slow) {
                    p = p.next;
                    slow = slow.next;
                    Steps.after("Walk p and slow together", "slow", idx(slow), "fast", idx(fast), "p", idx(p)); // @step
                }
                Steps.before("Return the cycle start", "slow", idx(slow), "fast", idx(fast), "p", idx(p)); // @step
                return p;
            }
        }
        Steps.before("Report no cycle", "slow", idx(slow), "fast", idx(fast)); // @step
        return null;
    }
    // @code-end
}
