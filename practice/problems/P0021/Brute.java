import java.util.*;

class Brute {
    // Collect every value from both lists, sort them, build a new list: O((m + n) log(m + n)).
    public ListNode mergeTwoLists(ListNode list1, ListNode list2) {
        List<Integer> vals = new ArrayList<>();
        for (ListNode node = list1; node != null; node = node.next) vals.add(node.val);
        for (ListNode node = list2; node != null; node = node.next) vals.add(node.val);
        Collections.sort(vals);
        ListNode result = null;
        for (int i = vals.size() - 1; i >= 0; i--) result = new ListNode(vals.get(i), result);
        return result;
    }
}
