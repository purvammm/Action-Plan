import java.util.*;

class Brute {
    // Copy the values to keep, then build a brand-new list from them: O(n) time, O(n) space.
    public ListNode removeElements(ListNode head, int val) {
        List<Integer> kept = new ArrayList<>();
        for (ListNode node = head; node != null; node = node.next) if (node.val != val) kept.add(node.val);
        ListNode result = null;
        for (int i = kept.size() - 1; i >= 0; i--) result = new ListNode(kept.get(i), result);
        return result;
    }
}
