// Lesson 10.3 · Checks every claim of the proof on every list of length 0 to 12 with every possible
// cycle entry (or none): phase 1 meets after k moves, where k is the smallest positive multiple of
// lambda that is at least mu; phase 2 stops on the entry after exactly mu moves; a list without a
// cycle makes fast fall off. Run: java --source 21 CycleProof.java
public class CycleProof {
    public static void main(String[] args) {
        int withCycle = 0, without = 0, failures = 0, mostMoves = 0;
        for (int n = 0; n <= 12; n++) {
            for (int pos = -1; pos < n; pos++) {
                ListNode[] node = new ListNode[n];
                for (int i = 0; i < n; i++) node[i] = new ListNode(7);        // equal values on purpose
                for (int i = 0; i + 1 < n; i++) node[i].next = node[i + 1];
                if (pos >= 0) node[n - 1].next = node[pos];
                ListNode head = n == 0 ? null : node[0];

                ListNode slow = head, fast = head, entry = null;
                int k = 0, phase2 = 0;
                boolean met = false;
                while (fast != null && fast.next != null) {
                    slow = slow.next;
                    fast = fast.next.next;
                    k++;
                    if (slow == fast) { met = true; break; }
                }
                if (met) {
                    ListNode p = head;
                    while (p != slow) { p = p.next; slow = slow.next; phase2++; }
                    entry = p;
                }
                if (pos < 0) {
                    without++;
                    if (met) failures++;
                    continue;
                }
                withCycle++;
                int mu = pos, lambda = n - pos;
                int expectedK = mu == 0 ? lambda : ((mu + lambda - 1) / lambda) * lambda;   // smallest positive multiple >= mu
                if (!met || entry != node[pos] || phase2 != mu || k != expectedK) failures++;
                mostMoves = Math.max(mostMoves, k + phase2);
            }
        }
        System.out.println("lists with a cycle: " + withCycle + ", without: " + without + ", claims that failed: " + failures);
        System.out.println("most moves in phase 1 and phase 2 together, for n <= 12: " + mostMoves);
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
