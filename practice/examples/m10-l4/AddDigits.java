// Lesson 10.4 · Adding two numbers stored as digit lists, least significant digit first, behind a
// dummy head. The loop must also run while a carry is left over. Run: java --source 21 AddDigits.java
public class AddDigits {
    static ListNode add(ListNode a, ListNode b, boolean keepCarry) {
        ListNode dummy = new ListNode(), tail = dummy;
        int carry = 0;
        while (a != null || b != null || (keepCarry && carry != 0)) {
            int sum = carry + (a != null ? a.val : 0) + (b != null ? b.val : 0);
            tail = tail.next = new ListNode(sum % 10);
            carry = sum / 10;
            if (a != null) a = a.next;
            if (b != null) b = b.next;
        }
        return dummy.next;
    }

    public static void main(String[] args) {
        ListNode a = new ListNode(9, new ListNode(9)), b = new ListNode(1);   // 99 + 1
        System.out.println("without the carry test: " + show(add(a, b, false)));
        System.out.println("with the carry test:    " + show(add(a, b, true)));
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
