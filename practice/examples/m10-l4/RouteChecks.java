// Lesson 10.4 · Three list tools (split at the middle, reverse, walk two lists together) combine
// into two Rail Saathi checks: is a route the same read from either end, and in which order are
// coaches announced when the announcements alternate between the two ends of the platform?
// Run: java --source 21 RouteChecks.java
public class RouteChecks {
    public static void main(String[] args) {
        ListNode symmetric = build(4, 7, 9, 7, 4), lopsided = build(4, 7, 9, 9, 4), even = build(3, 8, 8, 3);
        System.out.println(show(symmetric) + " reads the same both ways: " + isPalindrome(symmetric) + "; afterwards " + show(symmetric));
        System.out.println(show(lopsided) + " reads the same both ways: " + isPalindrome(lopsided) + "; afterwards " + show(lopsided));
        System.out.println(show(even) + " reads the same both ways: " + isPalindrome(even));
        ListNode coaches = build(1, 2, 3, 4, 5, 6, 7, 8);
        alternateEnds(coaches);
        System.out.println("announcement order for 8 coaches: " + show(coaches));
        ListNode odd = build(1, 2, 3, 4, 5);
        alternateEnds(odd);
        System.out.println("announcement order for 5 coaches: " + show(odd));
    }

    /** Cuts the list after its first middle and returns the second half (head must not be null). */
    static ListNode cutAfterFirstMiddle(ListNode head) {
        ListNode slow = head, fast = head.next;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
        }
        ListNode second = slow.next;
        slow.next = null;
        return second;
    }

    static ListNode reverse(ListNode head) {
        ListNode prev = null, curr = head;
        while (curr != null) {
            ListNode next = curr.next;
            curr.next = prev;
            prev = curr;
            curr = next;
        }
        return prev;
    }

    /** O(n) time, O(1) extra space; the list is put back as it was before returning. */
    static boolean isPalindrome(ListNode head) {
        if (head == null || head.next == null) return true;
        ListNode firstEnd = head;
        ListNode second = reverse(cutAfterFirstMiddle(head));   // the second half, read backwards
        boolean same = true;
        for (ListNode p = head, q = second; q != null; p = p.next, q = q.next) {
            if (p.val != q.val) { same = false; break; }
        }
        while (firstEnd.next != null) firstEnd = firstEnd.next; // the end of the first half
        firstEnd.next = reverse(second);                        // restore the input
        return same;
    }

    /** Reorders 1, 2, ..., n into 1, n, 2, n - 1, ... in place. */
    static void alternateEnds(ListNode head) {
        if (head == null || head.next == null) return;
        ListNode second = reverse(cutAfterFirstMiddle(head));
        // Invariant: p is the next node of the first half to keep, q the next of the reversed second
        // half; the nodes already woven alternate between the two halves.
        for (ListNode p = head, q = second; q != null; ) {
            ListNode pNext = p.next, qNext = q.next;            // save both rests first
            p.next = q;
            q.next = pNext;
            p = pNext;
            q = qNext;
        }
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
