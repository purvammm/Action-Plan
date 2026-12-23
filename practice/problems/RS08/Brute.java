import java.util.*;

class Brute {
    // Collect the AC coaches and the non-AC coaches (the nodes themselves) in two lists, then
    // relink every node in that order: O(n) time, O(n) extra space, and obviously stable.
    public ListNode acCoachesFirst(ListNode head) {
        List<ListNode> order = new ArrayList<>(), nonAc = new ArrayList<>();
        for (ListNode cur = head; cur != null; cur = cur.next) (cur.val > 0 ? order : nonAc).add(cur);
        order.addAll(nonAc);
        for (int i = 0; i < order.size(); i++) order.get(i).next = i + 1 < order.size() ? order.get(i + 1) : null;
        return order.isEmpty() ? null : order.get(0);
    }
}
