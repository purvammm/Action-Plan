// Lesson 10.3 · Why fast moves exactly two nodes per step. On 1 -> 2 -> 3, where 3 links back to
// 2 (mu = 1, lambda = 2), run both phases with fast moving 2 nodes per step and with 3. Phase 2
// needs the number of phase-1 moves to be a multiple of lambda, and only speed 2 guarantees it.
// Run: java --source 21 SpeedThree.java
public class SpeedThree {
    static String run(ListNode head, int speed) {
        ListNode slow = head, fast = head;
        int k = 0;
        do {                                                   // phase 1 (this list has a cycle)
            slow = slow.next;
            for (int s = 0; s < speed; s++) fast = fast.next;
            k++;
        } while (slow != fast);
        ListNode p = head;
        for (int moves = 0; moves <= 1000; moves++) {          // phase 2, capped
            if (p == slow) return "met after k = " + k + " moves; phase 2 stops on " + p.val + " after " + moves + " moves";
            p = p.next;
            slow = slow.next;
        }
        return "met after k = " + k + " moves; phase 2 has not stopped after 1000 moves";
    }

    public static void main(String[] args) {
        ListNode a = new ListNode(1), b = new ListNode(2), c = new ListNode(3);
        a.next = b;
        b.next = c;
        c.next = b;
        System.out.println("speed 2: " + run(a, 2));
        System.out.println("speed 3: " + run(a, 3));
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
