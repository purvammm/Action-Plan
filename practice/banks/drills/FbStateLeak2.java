// FbStateLeak2.java · find-the-bug item fb-state-leak-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbStateLeak2.java
import java.util.concurrent.Callable;

public class FbStateLeak2 {
    static class Buggy {
        // @code-start
        // Cheapest path from the top row to the bottom row, moving down, down-left or down-right.
        static int cheapestDescent(int[][] g) {
            int n = g[0].length;
            int[] prev = g[0].clone(), cur = new int[n];
            for (int r = 1; r < g.length; r++) {
                for (int c = 0; c < n; c++) {
                    int best = prev[c];
                    if (c > 0) best = Math.min(best, prev[c - 1]);
                    if (c + 1 < n) best = Math.min(best, prev[c + 1]);
                    cur[c] = best + g[r][c];
                }
                prev = cur; // @bug
            }
            int answer = Integer.MAX_VALUE;
            for (int v : prev) answer = Math.min(answer, v);
            return answer;
        }
        // @code-end
    }

    static class Fixed {
        static int cheapestDescent(int[][] g) {
            int n = g[0].length;
            int[] prev = g[0].clone(), cur = new int[n];
            for (int r = 1; r < g.length; r++) {
                for (int c = 0; c < n; c++) {
                    int best = prev[c];
                    if (c > 0) best = Math.min(best, prev[c - 1]);
                    if (c + 1 < n) best = Math.min(best, prev[c + 1]);
                    cur[c] = best + g[r][c];
                }
                prev = cur.clone(); // @fix
            }
            int answer = Integer.MAX_VALUE;
            for (int v : prev) answer = Math.min(answer, v);
            return answer;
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
        int[][] g = {{0, 0, 0}, {1, 9, 9}, {50, 1, 50}};
        System.out.println("input: cheapestDescent([[0, 0, 0], [1, 9, 9], [50, 1, 50]])");
        System.out.println("expected: " + attempt(() -> Fixed.cheapestDescent(g)));
        System.out.println("observed: " + attempt(() -> Buggy.cheapestDescent(g)));
    }
}
