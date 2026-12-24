// FbInvariant1.java · find-the-bug item fb-invariant-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbInvariant1.java
import java.util.Arrays;
import java.util.concurrent.Callable;

public class FbInvariant1 {
    static class Buggy {
        // @code-start
        // Fewest consecutive coaches whose free seats add up to at least the group size (values positive); 0 if none.
        static int fewestCoaches(int[] free, int group) {
            int left = 0, sum = 0, best = Integer.MAX_VALUE;
            for (int right = 0; right < free.length; right++) {
                sum += free[right];
                if (sum >= group) { // @bug
                    best = Math.min(best, right - left + 1);
                    sum -= free[left++];
                }
            }
            return best == Integer.MAX_VALUE ? 0 : best;
        }
        // @code-end
    }

    static class Fixed {
        static int fewestCoaches(int[] free, int group) {
            int left = 0, sum = 0, best = Integer.MAX_VALUE;
            for (int right = 0; right < free.length; right++) {
                sum += free[right];
                while (sum >= group) { // @fix
                    best = Math.min(best, right - left + 1);
                    sum -= free[left++];
                }
            }
            return best == Integer.MAX_VALUE ? 0 : best;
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
        int[] free = {1, 1, 1, 7};
        System.out.println("input: fewestCoaches(" + Arrays.toString(free) + ", 7)");
        System.out.println("expected: " + attempt(() -> Fixed.fewestCoaches(free, 7)));
        System.out.println("observed: " + attempt(() -> Buggy.fewestCoaches(free, 7)));
    }
}
