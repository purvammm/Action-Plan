// Lesson 10.3 · A Rail Saathi suburban service leaves the yard, then runs round a ring of stations
// for ever. Its "next stop" chain is a linked list with a cycle: where does the ring start, and how
// long is it? A plain line has no cycle: where is its middle stop, and its 2nd stop from the end?
// Run: java --source 21 RingRoute.java
public class RingRoute {
    static final String[] NAME = {"Yard", "Kurla", "Dadar", "Parel", "Worli", "Bandra"};
    static final String[] LINE = {"Thane", "Mulund", "Bhandup", "Vikhroli", "Ghatkopar", "Kurla"};

    public static void main(String[] args) {
        ListNode[] stop = new ListNode[NAME.length];
        for (int i = 0; i < stop.length; i++) stop[i] = new ListNode(i);
        for (int i = 0; i + 1 < stop.length; i++) stop[i].next = stop[i + 1];
        stop[5].next = stop[2];                                   // Bandra runs on to Dadar: the ring
        System.out.println("ring service: Yard > Kurla > Dadar > Parel > Worli > Bandra > back to Dadar");

        ListNode slow = stop[0], fast = stop[0];
        int k = 0;
        do {                                                      // phase 1 (this list has a cycle)
            slow = slow.next;
            fast = fast.next.next;
            k++;
        } while (slow != fast);
        System.out.println("phase 1: slow and fast meet at " + NAME[slow.val] + " after k = " + k + " moves");
        ListNode p = stop[0];
        int mu = 0;
        while (p != slow) {                                       // phase 2
            p = p.next;
            slow = slow.next;
            mu++;
        }
        System.out.println("phase 2: p and slow meet at " + NAME[p.val] + " after " + mu + " moves, so mu = " + mu);
        int lambda = 1;
        for (ListNode q = p.next; q != p; q = q.next) lambda++;
        System.out.println("ring length lambda = " + lambda + "; k = " + k + " is a multiple of lambda: " + (k % lambda == 0));

        ListNode line = null;
        for (int i = LINE.length - 1; i >= 0; i--) line = new ListNode(i, line);
        System.out.println("line: Thane > Mulund > Bhandup > Vikhroli > Ghatkopar > Kurla");
        System.out.println("middle (fast starts at head):      " + LINE[middle(line, false).val]);
        System.out.println("middle (fast starts at head.next): " + LINE[middle(line, true).val]);
        System.out.println("2nd stop from the end: " + LINE[nthFromEnd(line, 2).val]);
    }

    /** Second middle when fast starts at head; first middle when it starts at head.next. */
    static ListNode middle(ListNode head, boolean firstMiddle) {
        ListNode slow = head, fast = firstMiddle ? head.next : head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
        }
        return slow;
    }

    /** The nth node from the end (n = 1 is the last), with lead kept n nodes ahead of trail. */
    static ListNode nthFromEnd(ListNode head, int n) {
        ListNode lead = head, trail = head;
        for (int i = 0; i < n; i++) lead = lead.next;
        while (lead != null) {
            lead = lead.next;
            trail = trail.next;
        }
        return trail;
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
