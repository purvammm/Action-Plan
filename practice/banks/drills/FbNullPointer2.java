// FbNullPointer2.java · find-the-bug item fb-null-pointer-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbNullPointer2.java
import java.util.concurrent.Callable;

public class FbNullPointer2 {
    record Node(int fare, Node left, Node right) {}

    static class Buggy {
        // @code-start
        // record Node(int fare, Node left, Node right) {}
        // Is this fare stored in the binary search tree?
        static boolean contains(Node node, int fare) {
            if (node.left() == null && node.right() == null) return node.fare() == fare; // @bug
            if (node.fare() == fare) return true;
            return contains(fare < node.fare() ? node.left() : node.right(), fare);
        }
        // @code-end
    }

    static class Fixed {
        static boolean contains(Node node, int fare) {
            if (node == null) return false; // @fix
            if (node.fare() == fare) return true;
            return contains(fare < node.fare() ? node.left() : node.right(), fare);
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
        Node root = new Node(500, new Node(300, null, null), null);
        System.out.println("input: the tree 500 (left child 300, no right child); contains(root, 700)");
        System.out.println("expected: " + attempt(() -> Fixed.contains(root, 700)));
        System.out.println("observed: " + attempt(() -> Buggy.contains(root, 700)));
    }
}
