import java.util.*;

class Solution {
    public Node copyRandomList(Node head) {
        Map<Node, Node> copyOf = new HashMap<>();             // original node -> its copy
        for (Node cur = head; cur != null; cur = cur.next) {   // pass 1: exactly one copy per original node
            copyOf.put(cur, new Node(cur.val));
            Trace.row("pass", 1, "cur", cur.val, "cur.random", cur.random == null ? null : cur.random.val, "copy.next", null, "copy.random", null, "copies made", copyOf.size()); // @trace
        }
        // Invariant: for every original node before cur, its copy's next and random point to
        // copies (or are null), never to original nodes.
        for (Node cur = head; cur != null; cur = cur.next) {   // pass 2: wire the copies
            Node copy = copyOf.get(cur);
            copy.next = copyOf.get(cur.next);                  // get(null) is null, so the last copy ends the list
            copy.random = copyOf.get(cur.random);
            Trace.row("pass", 2, "cur", cur.val, "cur.random", cur.random == null ? null : cur.random.val, "copy.next", copy.next == null ? null : copy.next.val, "copy.random", copy.random == null ? null : copy.random.val, "copies made", copyOf.size()); // @trace
        }
        return copyOf.get(head);                               // null for an empty list
    }
}
