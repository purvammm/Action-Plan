// FbEdgeCase2.java · find-the-bug item fb-edge-case-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbEdgeCase2.java
import java.util.StringJoiner;
import java.util.concurrent.Callable;

public class FbEdgeCase2 {
    static final class Node {
        final int code;
        Node next;
        Node(int code, Node next) { this.code = code; this.next = next; }
    }

    static String show(Node head) {
        StringJoiner sj = new StringJoiner(", ", "[", "]");
        for (Node n = head; n != null; n = n.next) sj.add(String.valueOf(n.code));
        return sj.toString();
    }

    static class Buggy {
        // @code-start
        // class Node { final int code; Node next; }
        // Remove every coach with the given code from the train; return the new head.
        static Node removeAll(Node head, int code) {
            Node dummy = new Node(0, head);
            Node cur = head; // @bug
            while (cur.next != null) {
                if (cur.next.code == code) cur.next = cur.next.next;
                else cur = cur.next;
            }
            return dummy.next;
        }
        // @code-end
    }

    static class Fixed {
        static Node removeAll(Node head, int code) {
            Node dummy = new Node(0, head);
            Node cur = dummy; // @fix
            while (cur.next != null) {
                if (cur.next.code == code) cur.next = cur.next.next;
                else cur = cur.next;
            }
            return dummy.next;
        }
    }

    static String attempt(Callable<?> task) {
        try {
            return String.valueOf(task.call());
        } catch (NullPointerException e) {
            return "NullPointerException";
        } catch (Throwable e) {
            return e.getClass().getSimpleName() + (e.getMessage() == null ? "" : ": " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        System.out.println("input: removeAll([7, 7, 3], 7)");
        System.out.println("expected: " + attempt(() -> show(Fixed.removeAll(new Node(7, new Node(7, new Node(3, null))), 7))));
        System.out.println("observed: " + attempt(() -> show(Buggy.removeAll(new Node(7, new Node(7, new Node(3, null))), 7))));
    }
}
