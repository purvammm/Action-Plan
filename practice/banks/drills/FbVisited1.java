// FbVisited1.java · find-the-bug item fb-visited-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbVisited1.java
import java.util.*;
import java.util.concurrent.Callable;

public class FbVisited1 {
    static class Buggy {
        // @code-start
        // Fewest hops from src to every station (every hop counts 1).
        static int[] hops(List<List<Integer>> adj, int src) {
            int[] dist = new int[adj.size()];
            boolean[] seen = new boolean[adj.size()];
            Deque<Integer> q = new ArrayDeque<>(List.of(src));
            seen[src] = true;
            while (!q.isEmpty()) {
                int u = q.poll();
                seen[u] = true; // @bug
                for (int v : adj.get(u)) {
                    if (seen[v]) continue;
                    dist[v] = dist[u] + 1;
                    q.add(v);
                }
            }
            return dist;
        }
        // @code-end
    }

    static class Fixed {
        static int[] hops(List<List<Integer>> adj, int src) {
            int[] dist = new int[adj.size()];
            boolean[] seen = new boolean[adj.size()];
            Deque<Integer> q = new ArrayDeque<>(List.of(src));
            seen[src] = true;
            while (!q.isEmpty()) {
                int u = q.poll();
                // no "seen[u] = true" here: mark each station when it is queued // @fix
                for (int v : adj.get(u)) { // @fix
                    if (seen[v]) continue; // @fix
                    seen[v] = true; // @fix
                    dist[v] = dist[u] + 1; // @fix
                    q.add(v); // @fix
                } // @fix
            }
            return dist;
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
        List<List<Integer>> triangle = List.of(List.of(1, 2), List.of(0, 2), List.of(0, 1));
        System.out.println("input: a triangle 0-1, 0-2, 1-2; hops(adj, 0)");
        System.out.println("expected: " + attempt(() -> Arrays.toString(Fixed.hops(triangle, 0))));
        System.out.println("observed: " + attempt(() -> Arrays.toString(Buggy.hops(triangle, 0))));
    }
}
