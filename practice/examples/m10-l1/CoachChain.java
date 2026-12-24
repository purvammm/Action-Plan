// Lesson 10.1 · A Rail Saathi train as a singly linked list of coach numbers, with ListNode
// exactly as LeetCode defines it. Run: java --source 21 CoachChain.java
public class CoachChain {
    public static void main(String[] args) {
        ListNode train = build(101, 102, 103, 104);
        System.out.println("train            = " + show(train));

        // 1. Moving a reference variable changes nothing in the list.
        ListNode walker = train;
        walker = walker.next;
        walker = walker.next;
        System.out.println("walker is on " + walker.val + ", train = " + show(train));

        // 2. Assigning to a node's next field changes the list for everyone who reaches that node.
        ListNode pantry = new ListNode(900);
        pantry.next = walker.next;           // first the new node points at the rest of the train
        walker.next = pantry;                // then the old link is redirected to the new node
        System.out.println("insert after 103 = " + show(train));
        walker.next = walker.next.next;      // unlink the node after walker
        System.out.println("unlink after 103 = " + show(train));

        // 3. A dummy node before the head: position 0 needs no special case.
        train = removeAt(train, 0);
        System.out.println("remove at 0      = " + show(train));
        train = insertAt(train, 0, 100);
        System.out.println("insert 100 at 0  = " + show(train));
        train = insertAt(train, 4, 105);
        System.out.println("insert 105 at 4  = " + show(train));

        // 4. Two nodes holding the same number are still two different objects.
        ListNode a = new ListNode(7), b = new ListNode(7);
        System.out.println("a == b: " + (a == b) + ", a.val == b.val: " + (a.val == b.val));
    }

    /** Removes the node at position k (0 is the first coach) and returns the new head. */
    static ListNode removeAt(ListNode head, int k) {
        ListNode dummy = new ListNode(0, head);
        ListNode prev = dummy;                       // prev stops just before position k
        for (int i = 0; i < k; i++) prev = prev.next;
        prev.next = prev.next.next;
        return dummy.next;                           // not head: the head may be the node removed
    }

    /** Inserts a new node holding value at position k (0 to length) and returns the new head. */
    static ListNode insertAt(ListNode head, int k, int value) {
        ListNode dummy = new ListNode(0, head);
        ListNode prev = dummy;
        for (int i = 0; i < k; i++) prev = prev.next;
        prev.next = new ListNode(value, prev.next);  // the new node takes over prev's old link
        return dummy.next;
    }

    static ListNode build(int... values) {
        ListNode dummy = new ListNode(), tail = dummy;
        for (int v : values) {
            tail.next = new ListNode(v);
            tail = tail.next;
        }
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
