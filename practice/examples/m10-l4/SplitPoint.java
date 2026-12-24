// Lesson 10.4 · Try it: which halves does each split give, and what does merge sort do with the
// wrong one? Run: java --source 21 SplitPoint.java
public class SplitPoint {
    /** Cuts after slow and returns the second half; fast starts at head or at head.next. */
    static ListNode cut(ListNode head, boolean fastAtNext) {
        ListNode slow = head, fast = fastAtNext ? head.next : head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
        }
        ListNode second = slow.next;
        slow.next = null;
        return second;
    }

    static ListNode sort(ListNode head, boolean fastAtNext) {
        if (head == null || head.next == null) return head;
        ListNode second = cut(head, fastAtNext);
        return merge(sort(head, fastAtNext), sort(second, fastAtNext));
    }

    static ListNode merge(ListNode a, ListNode b) {
        ListNode dummy = new ListNode(), tail = dummy;
        while (a != null && b != null) {
            if (a.val <= b.val) { tail.next = a; a = a.next; } else { tail.next = b; b = b.next; }
            tail = tail.next;
        }
        tail.next = a != null ? a : b;
        return dummy.next;
    }

    public static void main(String[] args) {
        for (boolean fastAtNext : new boolean[]{true, false}) {
            String name = fastAtNext ? "fast = head.next" : "fast = head";
            for (int n : new int[]{4, 2}) {
                ListNode head = null;
                for (int i = n; i >= 1; i--) head = new ListNode(i, head);
                ListNode second = cut(head, fastAtNext);
                System.out.println(name + ", n = " + n + ": " + show(head) + " | " + show(second));
            }
            String result;
            try {
                result = show(sort(new ListNode(2, new ListNode(1)), fastAtNext));
            } catch (StackOverflowError e) {
                result = "StackOverflowError";
            }
            System.out.println(name + ", merge sort of [2, 1]: " + result);
        }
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
