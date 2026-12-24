// FbWrongTechnique1.java · find-the-bug item fb-wrong-technique-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbWrongTechnique1.java
import java.util.*;
import java.util.concurrent.Callable;

public class FbWrongTechnique1 {
    static class Buggy {
        // @code-start
        // Cheapest total fare from src to every station; every fare is positive. adj.get(u) holds {v, fare}.
        static int[] cheapest(List<List<int[]>> adj, int src) {
            int[] best = new int[adj.size()];
            Arrays.fill(best, -1);
            Queue<int[]> q = new ArrayDeque<>(); // @bug
            q.add(new int[]{src, 0});
            while (!q.isEmpty()) {
                int[] cur = q.poll();
                if (best[cur[0]] != -1) continue;
                best[cur[0]] = cur[1];
                for (int[] e : adj.get(cur[0]))
                    if (best[e[0]] == -1) q.add(new int[]{e[0], cur[1] + e[1]});
            }
            return best;
        }
        // @code-end
    }

    static class Fixed {
        static int[] cheapest(List<List<int[]>> adj, int src) {
            int[] best = new int[adj.size()];
            Arrays.fill(best, -1);
            Queue<int[]> q = new PriorityQueue<>(Comparator.comparingInt(x -> x[1])); // @fix
            q.add(new int[]{src, 0});
            while (!q.isEmpty()) {
                int[] cur = q.poll();
                if (best[cur[0]] != -1) continue;
                best[cur[0]] = cur[1];
                for (int[] e : adj.get(cur[0]))
                    if (best[e[0]] == -1) q.add(new int[]{e[0], cur[1] + e[1]});
            }
            return best;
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
        List<List<int[]>> adj = List.of(
                List.of(new int[]{1, 10}, new int[]{2, 1}),
                List.of(),
                List.of(new int[]{1, 2}));
        System.out.println("input: fares 0->1 = 10, 0->2 = 1, 2->1 = 2; cheapest(adj, 0)");
        System.out.println("expected: " + attempt(() -> Arrays.toString(Fixed.cheapest(adj, 0))));
        System.out.println("observed: " + attempt(() -> Arrays.toString(Buggy.cheapest(adj, 0))));
    }
}
