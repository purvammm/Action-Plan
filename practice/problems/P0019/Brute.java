import java.util.*;

class Brute {
    // Copy the values, delete the one at index size - n, build a new list.
    public ListNode removeNthFromEnd(ListNode head, int n) {
        List<Integer> vals = new ArrayList<>();
        for (ListNode node = head; node != null; node = node.next) vals.add(node.val);
        vals.remove(vals.size() - n);                 // remove(int index), not remove(Object)
        ListNode result = null;
        for (int i = vals.size() - 1; i >= 0; i--) result = new ListNode(vals.get(i), result);
        return result;
    }
}
