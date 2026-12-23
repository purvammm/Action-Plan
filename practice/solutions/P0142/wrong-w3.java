// Wrong version w3 of P0142: A HashSet of values instead of nodes (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public ListNode detectCycle(ListNode head) {
        Set<Integer> seen = new HashSet<>();
        for (ListNode node = head; node != null; node = node.next) {
            if (!seen.add(node.val)) return node;    // a repeated value, not a repeated node
        }
        return null;
    }
}
