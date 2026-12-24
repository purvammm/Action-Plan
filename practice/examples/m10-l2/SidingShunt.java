// Lesson 10.2 · Pushing a block of coaches into a dead-end siding and pulling it out again
// reverses the block (last in, first out). Shunting a rake block by block is reversal in groups
// of k; a short last block is left as it is. Rotating a duty roster is a cut and a reconnect.
// Run: java --source 21 SidingShunt.java
public class SidingShunt {
    public static void main(String[] args) {
        System.out.println("rake:              " + show(build(1, 2, 3, 4, 5, 6, 7, 8)));
        System.out.println("blocks of 3:       " + show(reverseInBlocks(build(1, 2, 3, 4, 5, 6, 7, 8), 3)));
        System.out.println("blocks of 4:       " + show(reverseInBlocks(build(1, 2, 3, 4, 5, 6, 7, 8), 4)));
        System.out.println("blocks of 9:       " + show(reverseInBlocks(build(1, 2, 3, 4, 5, 6, 7, 8), 9)));
        System.out.println("roster:            " + show(build(11, 12, 13, 14, 15)));
        System.out.println("rotate right by 2: " + show(rotateRight(build(11, 12, 13, 14, 15), 2)));
        System.out.println("rotate right by 7: " + show(rotateRight(build(11, 12, 13, 14, 15), 7)));
    }

    /** Reverses the count nodes after before (they must exist), reconnects both ends, and returns
     *  the last node of the reversed piece: the natural "before" of the next piece. */
    static ListNode reverseAfter(ListNode before, int count) {
        ListNode first = before.next;            // the piece's first node becomes its last
        ListNode prev = null, curr = first;
        for (int i = 0; i < count; i++) {        // the three-pointer loop, count times
            ListNode next = curr.next;
            curr.next = prev;
            prev = curr;
            curr = next;
        }
        before.next = prev;                      // before now leads into the piece's new first node
        first.next = curr;                       // the piece's new last node leads on to the rest
        return first;
    }

    static ListNode reverseInBlocks(ListNode head, int k) {
        ListNode dummy = new ListNode(0, head), before = dummy;
        while (true) {
            ListNode probe = before;             // are there k more nodes after before?
            for (int i = 0; i < k && probe != null; i++) probe = probe.next;
            if (probe == null) break;            // fewer than k left: they stay as they are
            before = reverseAfter(before, k);
        }
        return dummy.next;
    }

    static ListNode rotateRight(ListNode head, int k) {
        if (head == null) return null;
        int n = 1;
        ListNode last = head;
        while (last.next != null) { last = last.next; n++; }
        k %= n;                                  // rotating by n changes nothing
        if (k == 0) return head;
        ListNode newTail = head;                 // the node n - k - 1 steps from the head
        for (int i = 0; i < n - k - 1; i++) newTail = newTail.next;
        ListNode newHead = newTail.next;
        newTail.next = null;                     // cut after the new tail
        last.next = head;                        // and hang the old front after the old last node
        return newHead;
    }

    static ListNode build(int... values) {
        ListNode dummy = new ListNode(), tail = dummy;
        for (int v : values) tail = tail.next = new ListNode(v);
        return dummy.next;
    }

    static String show(ListNode head) {
        StringBuilder sb = new StringBuilder("[");
        for (ListNode p = head; p != null; p = p.next) sb.append(p.val).append(p.next != null ? ", " : "");
        return sb.append("]").toString();
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
