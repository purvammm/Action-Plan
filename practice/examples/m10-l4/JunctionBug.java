// Lesson 10.4 · Try it: two routes that may share their last stations. Each pointer walks its own
// route, then switches to the other route's head, so both walk a + b + c nodes in total.
// Run: java --source 21 JunctionBug.java
public class JunctionBug {
    static ListNode junction(ListNode headA, ListNode headB, boolean buggy) {
        ListNode a = headA, b = headB;
        int steps = 0;
        while (a != b) {
            if (++steps > 100) return new ListNode(-1);      // a guard so that the buggy version stops
            if (buggy) {
                a = (a.next == null) ? headB : a.next;       // switches one step too early: never null
                b = (b.next == null) ? headA : b.next;
            } else {
                a = (a == null) ? headB : a.next;            // null counts as a step
                b = (b == null) ? headA : b.next;
            }
        }
        return a;
    }

    public static void main(String[] args) {
        for (boolean buggy : new boolean[]{true, false}) {
            ListNode shared = new ListNode(30, new ListNode(40));
            ListNode routeA = new ListNode(10, new ListNode(20, shared));
            ListNode routeB = new ListNode(15, shared);
            ListNode separateA = new ListNode(1, new ListNode(2)), separateB = new ListNode(3);
            ListNode j1 = junction(routeA, routeB, buggy), j2 = junction(separateA, separateB, buggy);
            System.out.println((buggy ? "buggy" : "fixed") + ": shared tail gives " + (j1 == null ? "null" : String.valueOf(j1.val))
                + ", separate routes give " + (j2 == null ? "null" : j2.val == -1 ? "no answer after 100 steps" : String.valueOf(j2.val)));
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
