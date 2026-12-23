// Wrong version w3 of P0138: Interleaving without restoring the original (generated from the reference by tools/run-java.mjs)
class Solution {
    public Node copyRandomList(Node head) {
        if (head == null) return null;
        for (Node cur = head; cur != null; cur = cur.next.next) {   // weave: A, A', B, B', ...
            Node copy = new Node(cur.val);
            copy.next = cur.next;
            cur.next = copy;
        }
        for (Node cur = head; cur != null; cur = cur.next.next)
            if (cur.random != null) cur.next.random = cur.random.next;
        Node copyHead = head.next;
        for (Node copy = copyHead; copy.next != null; copy = copy.next)
            copy.next = copy.next.next;                               // unweaves the copies only
        return copyHead;
    }
}
