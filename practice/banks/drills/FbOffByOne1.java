// FbOffByOne1.java · find-the-bug item fb-off-by-one-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbOffByOne1.java
import java.util.Arrays;
import java.util.concurrent.Callable;

public class FbOffByOne1 {
    static class Buggy {
        // @code-start
        // Longest run of consecutive days whose total load is at most the budget (loads are non-negative).
        static int longestWithin(int[] load, int budget) {
            int left = 0, sum = 0, best = 0;
            for (int right = 0; right < load.length; right++) {
                sum += load[right];
                while (sum > budget) sum -= load[left++];
                best = Math.max(best, right - left); // @bug
            }
            return best;
        }
        // @code-end
    }

    static class Fixed {
        static int longestWithin(int[] load, int budget) {
            int left = 0, sum = 0, best = 0;
            for (int right = 0; right < load.length; right++) {
                sum += load[right];
                while (sum > budget) sum -= load[left++];
                best = Math.max(best, right - left + 1); // @fix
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
        int[] load = {2, 1, 1, 3, 1};
        System.out.println("input: longestWithin(" + Arrays.toString(load) + ", 4)");
        System.out.println("expected: " + attempt(() -> Fixed.longestWithin(load, 4)));
        System.out.println("observed: " + attempt(() -> Buggy.longestWithin(load, 4)));
    }
}
