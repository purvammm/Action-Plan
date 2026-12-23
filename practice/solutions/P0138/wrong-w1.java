// Wrong version w1 of P0138: Copying the random pointer as it is (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public Node copyRandomList(Node head) {
        Map<Node, Node> copyOf = new HashMap<>();             // original node -> its copy
        for (Node cur = head; cur != null; cur = cur.next) {   // pass 1: exactly one copy per original node
            copyOf.put(cur, new Node(cur.val));
        }
        // Invariant: for every original node before cur, its copy's next and random point to
        // copies (or are null), never to original nodes.
        for (Node cur = head; cur != null; cur = cur.next) {   // pass 2: wire the copies
            Node copy = copyOf.get(cur);
            copy.next = copyOf.get(cur.next);                  // get(null) is null, so the last copy ends the list
            copy.random = cur.random;                          // still an original node
        }
        return copyOf.get(head);                               // null for an empty list
    }
}
