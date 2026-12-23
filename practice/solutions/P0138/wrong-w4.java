// Wrong version w4 of P0138: Interleaving without the null check on random (generated from the reference by tools/run-java.mjs)
class Solution {
    public Node copyRandomList(Node head) {
        if (head == null) return null;
        for (Node cur = head; cur != null; cur = cur.next.next) {   // weave: A, A', B, B', ...
            Node copy = new Node(cur.val);
            copy.next = cur.next;
            cur.next = copy;
        }
        for (Node cur = head; cur != null; cur = cur.next.next)
            cur.next.random = cur.random.next;                        // fails when random is null
        Node copyHead = head.next;
        for (Node cur = head; cur != null; cur = cur.next) {
            Node copy = cur.next;
            cur.next = copy.next;                                     // restore the original
            copy.next = copy.next == null ? null : copy.next.next;
        }
        return copyHead;
    }
}
