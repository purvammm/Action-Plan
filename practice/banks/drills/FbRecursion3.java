// FbRecursion3.java · find-the-bug item fb-recursion-3 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbRecursion3.java
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;

public class FbRecursion3 {
    static class Buggy {
        // @code-start
        // Every way to choose k of the stations 0..n-1, each choice in increasing order.
        static void choose(int n, int k, int start, List<Integer> path, List<List<Integer>> out) {
            if (path.size() == k) {
                out.add(new ArrayList<>(path));
                return;
            }
            for (int j = start; j < n; j++) {
                path.add(j);
                choose(n, k, start + 1, path, out); // @bug
                path.remove(path.size() - 1);
            }
        }
        // @code-end
    }

    static class Fixed {
        static void choose(int n, int k, int start, List<Integer> path, List<List<Integer>> out) {
            if (path.size() == k) {
                out.add(new ArrayList<>(path));
                return;
            }
            for (int j = start; j < n; j++) {
                path.add(j);
                choose(n, k, j + 1, path, out); // @fix
                path.remove(path.size() - 1);
            }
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
        System.out.println("input: choose(3, 2, 0, [], out); print out");
        System.out.println("expected: " + attempt(() -> { List<List<Integer>> out = new ArrayList<>(); Fixed.choose(3, 2, 0, new ArrayList<>(), out); return out; }));
        System.out.println("observed: " + attempt(() -> { List<List<Integer>> out = new ArrayList<>(); Buggy.choose(3, 2, 0, new ArrayList<>(), out); return out; }));
    }
}
