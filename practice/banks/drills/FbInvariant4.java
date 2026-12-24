// FbInvariant4.java · find-the-bug item fb-invariant-4 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbInvariant4.java
import java.util.concurrent.Callable;

public class FbInvariant4 {
    static class Buggy {
        // @code-start
        // Union-find over stations: each group is a tree, and find returns its root.
        static int find(int[] parent, int x) {
            while (parent[x] != x) {
                parent[x] = parent[parent[x]];
                x = parent[x];
            }
            return x;
        }

        static void union(int[] parent, int a, int b) {
            parent[a] = b; // @bug
        }
        // @code-end
    }

    static class Fixed {
        static int find(int[] parent, int x) {
            while (parent[x] != x) {
                parent[x] = parent[parent[x]];
                x = parent[x];
            }
            return x;
        }

        static void union(int[] parent, int a, int b) {
            parent[find(parent, a)] = find(parent, b); // @fix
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
        System.out.println("input: 4 stations; union(0, 1); union(0, 2); find(1) == find(2)?");
        System.out.println("expected: " + attempt(() -> {
            int[] p = {0, 1, 2, 3};
            Fixed.union(p, 0, 1);
            Fixed.union(p, 0, 2);
            return Fixed.find(p, 1) == Fixed.find(p, 2);
        }));
        System.out.println("observed: " + attempt(() -> {
            int[] p = {0, 1, 2, 3};
            Buggy.union(p, 0, 1);
            Buggy.union(p, 0, 2);
            return Buggy.find(p, 1) == Buggy.find(p, 2);
        }));
    }
}
