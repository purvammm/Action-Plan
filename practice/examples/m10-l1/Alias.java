// Lesson 10.1 · Try it: which lines change the list, and which only move a reference?
// Run: java --source 21 Alias.java
public class Alias {
    public static void main(String[] args) {
        ListNode head = new ListNode(4, new ListNode(8, new ListNode(15, new ListNode(16))));
        ListNode p = head.next;      // p is on the node holding 8
        p = p.next;                  // p moves on to 15
        p.next = null;               // a link changes
        head.next.val = 42;          // a value changes
        StringBuilder sb = new StringBuilder("[");
        for (ListNode q = head; q != null; q = q.next) sb.append(q.val).append(q.next != null ? ", " : "");
        System.out.println(sb.append("]"));
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
