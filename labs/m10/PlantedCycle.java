// Module 10 lab, investigation: a planted bug in AC Coaches First (RS08). The method planted()
// below is a correct solution with one line deleted: nonAcTail.next = null. Before you run this
// file, write your rule for "on which trains does the planted version loop?" in predictLoop.
// The program then tries every train of 0 to 10 coaches (every pattern of AC and non-AC coaches),
// detects a loop in each result with Floyd's algorithm from lesson 10.3, and reports every train
// on which your rule and the real behaviour disagree.
// Run: java --source 21 PlantedCycle.java
public class PlantedCycle {

    // YOUR RULE. codes[i] > 0 is an AC coach. Return true if you predict that planted() returns a
    // list with a loop for this train.
    static boolean predictLoop(int[] codes) {
        return false;
    }

    // The planted bug: identical to a correct solution except that the last non-AC coach keeps
    // its old next pointer.
    static ListNode planted(ListNode head) {
        ListNode acDummy = new ListNode(), nonAcDummy = new ListNode();
        ListNode acTail = acDummy, nonAcTail = nonAcDummy;
        for (ListNode cur = head; cur != null; cur = cur.next) {
            if (cur.val > 0) {
                acTail.next = cur;
                acTail = cur;
            } else {
                nonAcTail.next = cur;
                nonAcTail = cur;
            }
        }
        acTail.next = nonAcDummy.next;
        return acDummy.next;
    }

    // Floyd's two phases: the first node of the loop, or null when the list ends.
    static ListNode loopStart(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            if (slow == fast) {
                ListNode p = head;
                while (p != slow) {
                    p = p.next;
                    slow = slow.next;
                }
                return p;
            }
        }
        return null;
    }

    static ListNode build(int[] codes) {
        ListNode head = null;
        for (int i = codes.length - 1; i >= 0; i--) head = new ListNode(codes[i], head);
        return head;
    }

    static String show(int[] codes) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < codes.length; i++) sb.append(i > 0 ? ", " : "").append(codes[i]);
        return sb.append("]").toString();
    }

    public static void main(String[] args) {
        int trains = 0, loops = 0, disagree = 0;
        String first = null;
        for (int n = 0; n <= 10; n++) {
            for (int mask = 0; mask < (1 << n); mask++) {
                int[] codes = new int[n];
                for (int i = 0; i < n; i++) codes[i] = ((mask >> i) & 1) == 1 ? i + 1 : -(i + 1);
                boolean loopsHere = loopStart(planted(build(codes))) != null;
                trains++;
                if (loopsHere) loops++;
                if (loopsHere != predictLoop(codes)) {
                    disagree++;
                    if (first == null) first = show(codes) + ": the planted version " + (loopsHere ? "loops" : "does not loop") + ", your rule said it " + (loopsHere ? "would not" : "would");
                }
            }
        }
        System.out.println("trains tried: " + trains + ", the planted version loops on " + loops);
        System.out.println("your rule disagrees on " + disagree + (first == null ? " trains" : " trains; the first: " + first));

        int[] example = {3, -1, 5, -2, 7};
        ListNode result = planted(build(example));
        ListNode start = loopStart(result);
        int mu = 0, lambda = 1;
        for (ListNode p = result; p != start; p = p.next) mu++;
        for (ListNode p = start.next; p != start; p = p.next) lambda++;
        System.out.println("planted version on " + show(example) + ": the loop starts at coach " + start.val + ", mu = " + mu + ", lambda = " + lambda);
    }
}

class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int val) { this.val = val; }
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
