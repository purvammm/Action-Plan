// Lesson 10.4 · Merging, splitting and sorting. Three tools: merge two sorted lists behind a dummy
// head, cut a list after its first middle, and walk two lists in step. Merge sort, reorder and
// palindrome checks are combinations of them (reverse comes from lesson 10.2).
class MergeSplitSort {

    // Merge two sorted lists by relinking their nodes: O(m + n) time, O(1) extra space.
    // Invariant: dummy.next .. tail is the sorted merge of every node taken so far, and each
    // taken node is <= every node still waiting in a and b.
    static ListNode merge(ListNode a, ListNode b) {
        ListNode dummy = new ListNode(), tail = dummy;
        while (a != null && b != null) {
            if (a.val <= b.val) {        // <= takes a first on a tie: the merge is stable
                tail.next = a;
                a = a.next;
            } else {
                tail.next = b;
                b = b.next;
            }
            tail = tail.next;
        }
        tail.next = (a != null) ? a : b; // the leftover is already sorted: one link
        return dummy.next;
    }

    // Cut after the first middle and return the second half (head != null). With fast starting
    // at head.next, a list of 2 splits 1 + 1, so merge sort always makes progress.
    static ListNode cutAfterFirstMiddle(ListNode head) {
        ListNode slow = head, fast = head.next;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
        }
        ListNode second = slow.next;
        slow.next = null;                // two independent lists now
        return second;
    }

    // Merge sort on a list: O(n log n) time, O(log n) recursion stack, no arrays.
    static ListNode sortList(ListNode head) {
        if (head == null || head.next == null) return head;
        ListNode second = cutAfterFirstMiddle(head);
        return merge(sortList(head), sortList(second));
    }

    // Weave b into a: a1, b1, a2, b2, ... (b no longer than a). Used by reorder after reversing
    // the second half. What varies: which halves you weave and whether you compare instead.
    static void interleave(ListNode a, ListNode b) {
        while (b != null) {
            ListNode aNext = a.next, bNext = b.next;   // save both rests before relinking
            a.next = b;
            b.next = aNext;
            a = aNext;
            b = bNext;
        }
    }

    // First shared node of two lists, or null. Each pointer walks its list, then the other's,
    // so both walk lenA + lenB nodes and reach the shared part (or null) together.
    static ListNode firstShared(ListNode headA, ListNode headB) {
        ListNode a = headA, b = headB;
        while (a != b) {
            a = (a == null) ? headB : a.next;           // null counts as one step
            b = (b == null) ? headA : b.next;
        }
        return a;
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
