// FbNullPointer1.java · find-the-bug item fb-null-pointer-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbNullPointer1.java
import java.util.StringJoiner;
import java.util.concurrent.Callable;

public class FbNullPointer1 {
    static final class Node {
        final int minute;
        Node next;
        Node(int minute, Node next) { this.minute = minute; this.next = next; }
    }

    static String show(Node head) {
        StringJoiner sj = new StringJoiner(", ", "[", "]");
        for (Node n = head; n != null; n = n.next) sj.add(String.valueOf(n.minute));
        return sj.toString();
    }

    static class Buggy {
        // @code-start
        // class Node { final int minute; Node next; }
        // Merge two sorted lists of arrival minutes into one sorted list.
        static Node merge(Node a, Node b) {
            Node dummy = new Node(0, null), tail = dummy;
            while (a != null || b != null) { // @bug
                if (a.minute <= b.minute) { tail.next = a; a = a.next; }
                else { tail.next = b; b = b.next; }
                tail = tail.next;
            }
            tail.next = a != null ? a : b;
            return dummy.next;
        }
        // @code-end
    }

    static class Fixed {
        static Node merge(Node a, Node b) {
            Node dummy = new Node(0, null), tail = dummy;
            while (a != null && b != null) { // @fix
                if (a.minute <= b.minute) { tail.next = a; a = a.next; }
                else { tail.next = b; b = b.next; }
                tail = tail.next;
            }
            tail.next = a != null ? a : b;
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
        System.out.println("input: merge([540, 600], [570])");
        System.out.println("expected: " + attempt(() -> show(Fixed.merge(new Node(540, new Node(600, null)), new Node(570, null)))));
        System.out.println("observed: " + attempt(() -> show(Buggy.merge(new Node(540, new Node(600, null)), new Node(570, null)))));
    }
}
