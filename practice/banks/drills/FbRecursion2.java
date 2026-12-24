// FbRecursion2.java · find-the-bug item fb-recursion-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbRecursion2.java
import java.util.concurrent.Callable;

public class FbRecursion2 {
    record Node(int fare, Node left, Node right) {}

    static class Buggy {
        // @code-start
        // record Node(int fare, Node left, Node right) {}
        // Is there a root-to-leaf route whose fares add up exactly to the target?
        static boolean hasRoute(Node n, int target) {
            if (n == null) return target == 0; // @bug
            int rest = target - n.fare();
            if (n.left() == null && n.right() == null) return rest == 0;
            return hasRoute(n.left(), rest) || hasRoute(n.right(), rest);
        }
        // @code-end
    }

    static class Fixed {
        static boolean hasRoute(Node n, int target) {
            if (n == null) return false; // @fix
            int rest = target - n.fare();
            if (n.left() == null && n.right() == null) return rest == 0;
            return hasRoute(n.left(), rest) || hasRoute(n.right(), rest);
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
        Node root = new Node(5, new Node(3, null, null), null);
        System.out.println("input: the tree 5 (left child 3, no right child); hasRoute(root, 5)");
        System.out.println("expected: " + attempt(() -> Fixed.hasRoute(root, 5)));
        System.out.println("observed: " + attempt(() -> Buggy.hasRoute(root, 5)));
    }
}
