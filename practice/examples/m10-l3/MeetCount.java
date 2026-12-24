// Lesson 10.3 · Try it: eight nodes, and the last one links back to #3.
// Run: java --source 21 MeetCount.java
public class MeetCount {
    public static void main(String[] args) {
        ListNode[] node = new ListNode[8];
        for (int i = 0; i < 8; i++) node[i] = new ListNode(i + 1);
        for (int i = 0; i + 1 < 8; i++) node[i].next = node[i + 1];
        node[7].next = node[3];

        ListNode slow = node[0], fast = node[0];
        int k = 0;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            k++;
            if (slow == fast) break;
        }
        System.out.println("phase 1: met after " + k + " moves on #" + (slow.val - 1));
        ListNode p = node[0];
        int moves = 0;
        while (p != slow) { p = p.next; slow = slow.next; moves++; }
        System.out.println("phase 2: " + moves + " moves, entry #" + (p.val - 1));
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
