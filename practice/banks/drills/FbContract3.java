// FbContract3.java · find-the-bug item fb-contract-3 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbContract3.java
import java.util.concurrent.Callable;

public class FbContract3 {
    static final class Node {
        final Node[] next = new Node[26];
        boolean end;   // a stored station name ends here
    }

    static void insert(Node root, String name) {
        Node cur = root;
        for (char c : name.toCharArray()) {
            if (cur.next[c - 'a'] == null) cur.next[c - 'a'] = new Node();
            cur = cur.next[c - 'a'];
        }
        cur.end = true;
    }

    static class Buggy {
        // @code-start
        // class Node { final Node[] next = new Node[26]; boolean end; }
        // Is this exact station name stored in the trie?
        static boolean contains(Node root, String name) {
            Node cur = root;
            for (char c : name.toCharArray()) {
                cur = cur.next[c - 'a'];
                if (cur == null) return false;
            }
            return cur != null; // @bug
        }
        // @code-end
    }

    static class Fixed {
        static boolean contains(Node root, String name) {
            Node cur = root;
            for (char c : name.toCharArray()) {
                cur = cur.next[c - 'a'];
                if (cur == null) return false;
            }
            return cur.end; // @fix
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
        Node root = new Node();
        insert(root, "kota");
        insert(root, "kottayam");
        System.out.println("input: stored \"kota\" and \"kottayam\"; contains(root, \"kott\")");
        System.out.println("expected: " + attempt(() -> Fixed.contains(root, "kott")));
        System.out.println("observed: " + attempt(() -> Buggy.contains(root, "kott")));
    }
}
