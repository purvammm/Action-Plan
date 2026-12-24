import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.Map;

// Lesson 10.5 · Each station on a Rail Saathi route links to the next station and may also point
// at one "change here for the express" station anywhere on the same route (a random pointer).
// A deep copy must recreate both kinds of link between the new nodes. Two ways: a map from each
// original node to its copy, and weaving each copy in right after its original.
// Run: java --source 21 CopyRoute.java
public class CopyRoute {
    static final class Node {
        int val;
        Node next, random;
        Node(int val) { this.val = val; }
    }

    static Node copyWithMap(Node head) {
        Map<Node, Node> copyOf = new HashMap<>();          // Node has no equals(): keys compare by identity
        for (Node cur = head; cur != null; cur = cur.next) copyOf.put(cur, new Node(cur.val));
        for (Node cur = head; cur != null; cur = cur.next) {
            Node copy = copyOf.get(cur);
            copy.next = copyOf.get(cur.next);              // get(null) is null: no special case
            copy.random = copyOf.get(cur.random);
        }
        return copyOf.get(head);
    }

    static Node copyByWeaving(Node head) {
        for (Node cur = head; cur != null; cur = cur.next.next) {   // 1. A A' B B' C C' ...
            Node copy = new Node(cur.val);
            copy.next = cur.next;
            cur.next = copy;
        }
        for (Node cur = head; cur != null; cur = cur.next.next) {   // 2. the copy of x is x.next
            if (cur.random != null) cur.next.random = cur.random.next;
        }
        Node dummy = new Node(0), tail = dummy;
        for (Node cur = head; cur != null; cur = cur.next) {        // 3. unweave both lists
            Node copy = cur.next;
            cur.next = copy.next;                                   // restore the original
            tail.next = copy;
            tail = copy;
        }
        return dummy.next;
    }

    /** "value(random value)" for each node, with "-" for a null random pointer. */
    static String describe(Node head) {
        StringBuilder sb = new StringBuilder();
        for (Node p = head; p != null; p = p.next) sb.append(sb.length() > 0 ? " " : "").append(p.val).append('(').append(p.random == null ? "-" : String.valueOf(p.random.val)).append(')');
        return sb.toString();
    }

    static boolean sharesNodes(Node a, Node b) {
        Map<Node, Boolean> seen = new IdentityHashMap<>();
        for (Node p = a; p != null; p = p.next) seen.put(p, true);
        for (Node p = a; p != null; p = p.next) if (p.random != null) seen.put(p.random, true);
        for (Node q = b; q != null; q = q.next) if (seen.containsKey(q) || (q.random != null && seen.containsKey(q.random))) return true;
        return false;
    }

    public static void main(String[] args) {
        Node[] s = new Node[5];
        int[] codes = {11, 12, 13, 14, 15};
        for (int i = 0; i < 5; i++) s[i] = new Node(codes[i]);
        for (int i = 0; i + 1 < 5; i++) s[i].next = s[i + 1];
        s[0].random = s[2];
        s[1].random = s[2];
        s[3].random = s[0];
        s[4].random = s[4];                                  // a station can point at itself
        String before = describe(s[0]);
        System.out.println("original:          " + before);
        Node a = copyWithMap(s[0]);
        System.out.println("copy with a map:   " + describe(a) + ", shares nodes: " + sharesNodes(s[0], a));
        Node b = copyByWeaving(s[0]);
        System.out.println("copy by weaving:   " + describe(b) + ", shares nodes: " + sharesNodes(s[0], b));
        System.out.println("original restored: " + describe(s[0]).equals(before));
    }
}
