// FbUpdateOrder3.java · find-the-bug item fb-update-order-3 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbUpdateOrder3.java
import java.util.*;
import java.util.concurrent.Callable;

public class FbUpdateOrder3 {
    static class Buggy {
        // @code-start
        // Kahn's algorithm: an order of the n jobs that respects every rule {a, b} ("a before b").
        static List<Integer> order(int n, int[][] rules) {
            List<List<Integer>> after = new ArrayList<>();
            for (int i = 0; i < n; i++) after.add(new ArrayList<>());
            int[] indeg = new int[n];
            for (int[] r : rules) {
                after.get(r[0]).add(r[1]);
                indeg[r[1]]++;
            }
            Deque<Integer> ready = new ArrayDeque<>();
            for (int i = 0; i < n; i++) if (indeg[i] == 0) ready.add(i);
            List<Integer> out = new ArrayList<>();
            while (!ready.isEmpty()) {
                int u = ready.poll();
                out.add(u);
                for (int v : after.get(u)) if (indeg[v]-- == 0) ready.add(v); // @bug
            }
            return out;
        }
        // @code-end
    }

    static class Fixed {
        static List<Integer> order(int n, int[][] rules) {
            List<List<Integer>> after = new ArrayList<>();
            for (int i = 0; i < n; i++) after.add(new ArrayList<>());
            int[] indeg = new int[n];
            for (int[] r : rules) {
                after.get(r[0]).add(r[1]);
                indeg[r[1]]++;
            }
            Deque<Integer> ready = new ArrayDeque<>();
            for (int i = 0; i < n; i++) if (indeg[i] == 0) ready.add(i);
            List<Integer> out = new ArrayList<>();
            while (!ready.isEmpty()) {
                int u = ready.poll();
                out.add(u);
                for (int v : after.get(u)) if (--indeg[v] == 0) ready.add(v); // @fix
            }
            return out;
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
        int[][] rules = {{0, 1}, {1, 2}};
        System.out.println("input: order(3, [[0, 1], [1, 2]])");
        System.out.println("expected: " + attempt(() -> Fixed.order(3, rules)));
        System.out.println("observed: " + attempt(() -> Buggy.order(3, rules)));
    }
}
