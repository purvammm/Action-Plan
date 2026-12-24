// FbGreedy1.java · find-the-bug item fb-greedy-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbGreedy1.java
import java.util.Arrays;
import java.util.concurrent.Callable;

public class FbGreedy1 {
    static class Buggy {
        // @code-start
        // One clerk serves the waiting passengers one at a time. Choose the order that makes
        // the sum of everyone's waiting time (before their own service starts) as small as possible.
        static long totalWait(int[] serviceMinutes) {
            int[] s = serviceMinutes.clone();
            Arrays.sort(s);
            long clock = 0, total = 0;
            for (int i = s.length - 1; i >= 0; i--) { // @bug
                total += clock;
                clock += s[i];
            }
            return total;
        }
        // @code-end
    }

    static class Fixed {
        static long totalWait(int[] serviceMinutes) {
            int[] s = serviceMinutes.clone();
            Arrays.sort(s);
            long clock = 0, total = 0;
            for (int i = 0; i < s.length; i++) { // @fix
                total += clock;
                clock += s[i];
            }
            return total;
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
        int[] minutes = {5, 1, 3};
        System.out.println("input: totalWait([5, 1, 3])");
        System.out.println("expected: " + attempt(() -> Fixed.totalWait(minutes)));
        System.out.println("observed: " + attempt(() -> Buggy.totalWait(minutes)));
    }
}
