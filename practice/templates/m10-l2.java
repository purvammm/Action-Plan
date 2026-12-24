// Lesson 10.2 · Reversal. Every version is the same four lines: save the rest, turn one link,
// move prev, move curr. What changes between problems is where the reversed piece starts and ends
// and how its two ends are reconnected to the rest of the list.
class Reversal {

    // Reverse the whole list in place: O(n) time, O(1) extra space.
    static ListNode reverse(ListNode head) {
        ListNode prev = null, curr = head;
        // Invariant: prev heads the reversed part (the nodes passed so far, pointing backwards),
        // curr heads the untouched rest, and no link joins the two parts.
        while (curr != null) {
            ListNode next = curr.next;   // 1. save the rest
            curr.next = prev;            // 2. turn one link around
            prev = curr;                 // 3. the reversed part grows
            curr = next;                 // 4. the rest shrinks
        }
        return prev;                     // curr is null; prev is the old last node
    }

    // The same by recursion: O(n) time and O(n) stack frames (too deep for very long lists).
    static ListNode reverseRecursive(ListNode head) {
        if (head == null || head.next == null) return head;
        ListNode newHead = reverseRecursive(head.next);   // the rest is reversed; head.next is its last node
        head.next.next = head;                            // hang head after it
        head.next = null;                                 // head is the new end
        return newHead;
    }

    // Reverse the count nodes after before (they must exist) and reconnect both ends. Returns the
    // piece's new last node (its old first node), which is the "before" of whatever follows.
    static ListNode reverseAfter(ListNode before, int count) {
        ListNode first = before.next, prev = null, curr = first;
        for (int i = 0; i < count; i++) {
            ListNode next = curr.next;
            curr.next = prev;
            prev = curr;
            curr = next;
        }
        before.next = prev;              // before leads into the piece's new first node
        first.next = curr;               // the piece's new last node leads on to the rest
        return first;
    }

    // Reverse every full block of k nodes; a short last block stays as it is.
    // What varies: how before is found (a walk to a position, every k nodes, the middle) and
    // whether a short piece is reversed or left alone.
    static ListNode reverseInBlocks(ListNode head, int k) {
        ListNode dummy = new ListNode(0, head), before = dummy;   // the dummy covers a piece that starts at the head
        while (true) {
            ListNode probe = before;
            for (int i = 0; i < k && probe != null; i++) probe = probe.next;
            if (probe == null) return dummy.next;                 // fewer than k nodes left
            before = reverseAfter(before, k);
        }
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
