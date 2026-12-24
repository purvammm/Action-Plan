// Lesson 10.3 · Try it: which middle does each starting position of fast give?
// Run: java --source 21 MiddleTwoWays.java
public class MiddleTwoWays {
    static ListNode middle(ListNode head, boolean fastAtNext) {
        ListNode slow = head, fast = fastAtNext ? head.next : head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
        }
        return slow;
    }

    public static void main(String[] args) {
        for (int n : new int[]{6, 5, 2}) {
            ListNode head = null;
            for (int i = n; i >= 1; i--) head = new ListNode(i, head);
            System.out.println("n = " + n + ": fast = head gives " + middle(head, false).val + ", fast = head.next gives " + middle(head, true).val);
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
