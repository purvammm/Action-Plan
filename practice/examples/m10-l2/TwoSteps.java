// Lesson 10.2 · Try it: the reversal loop stopped after two full iterations.
// Run: java --source 21 TwoSteps.java
public class TwoSteps {
    public static void main(String[] args) {
        ListNode head = new ListNode(1, new ListNode(2, new ListNode(3, new ListNode(4))));
        ListNode prev = null, curr = head;
        for (int iteration = 0; iteration < 2; iteration++) {
            ListNode next = curr.next;
            curr.next = prev;
            prev = curr;
            curr = next;
        }
        System.out.println("prev = " + show(prev) + ", curr = " + show(curr));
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
