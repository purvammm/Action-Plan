// Mirror of the linked-list/remove-nth engine (src/app/widgets/linked-list.js): remove the nth
// node from the end with a lead pointer n nodes ahead of trail, both starting at a dummy node
// (LeetCode 19), as in the reference solution of P0019. Pointers are recorded as the index of
// their node, or "dummy"; the result as the list that hangs off dummy.next.
// Check: node tools/verify-widgets.mjs --only linked-list/remove-nth
import java.util.*;

class RemoveNth {
    static final class ListNode {
        int val;
        ListNode next;
        int index = -1;
        ListNode(int val, ListNode next) { this.val = val; this.next = next; }
    }

    static ListNode build(int[] values) {
        ListNode head = null;
        for (int i = values.length - 1; i >= 0; i--) {
            head = new ListNode(values[i], head);
            head.index = i;
        }
        return head;
    }

    static Object ref(ListNode p) { return p == null ? null : p.index < 0 ? "dummy" : (Object) p.index; }

    static List<Integer> chain(ListNode p) {
        if (p == null) return null;
        List<Integer> out = new ArrayList<>();
        for (ListNode q = p; q != null; q = q.next) out.add(q.val);
        return out;
    }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> removeNthFromEnd(build(in.ints("list")), in.integer("n")));
    }

    // @code-start
    static ListNode removeNthFromEnd(ListNode head, int n) {
        ListNode dummy = new ListNode(0, head);
        ListNode lead = dummy, trail = dummy;
        Steps.after("Start both at the dummy", "n", n, "lead", ref(lead), "trail", ref(trail)); // @step
        for (int i = 0; i < n; i++) {
            lead = lead.next;
            Steps.after("Open a gap of n nodes", "n", n, "i", i, "lead", ref(lead), "trail", ref(trail)); // @step
        }
        while (lead.next != null) {
            lead = lead.next;
            trail = trail.next;
            Steps.after("Walk until lead is the last node", "n", n, "lead", ref(lead), "trail", ref(trail)); // @step
        }
        trail.next = trail.next.next;
        Steps.after("Unlink the target", "n", n, "lead", ref(lead), "trail", ref(trail), "list", chain(dummy.next)); // @step
        Steps.before("Return the new head", "n", n, "lead", ref(lead), "trail", ref(trail), "returns", chain(dummy.next)); // @step
        return dummy.next;
    }
    // @code-end
}
