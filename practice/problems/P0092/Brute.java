import java.util.*;

class Brute {
    // Copy the values, reverse the sublist of positions left..right, build a new list.
    public ListNode reverseBetween(ListNode head, int left, int right) {
        List<Integer> vals = new ArrayList<>();
        for (ListNode node = head; node != null; node = node.next) vals.add(node.val);
        Collections.reverse(vals.subList(left - 1, right));
        ListNode result = null;
        for (int i = vals.size() - 1; i >= 0; i--) result = new ListNode(vals.get(i), result);
        return result;
    }
}
