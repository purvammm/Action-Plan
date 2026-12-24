// FbStateLeak1.java · find-the-bug item fb-state-leak-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbStateLeak1.java
import java.util.Arrays;
import java.util.concurrent.Callable;

public class FbStateLeak1 {
    static class Buggy {
        // @code-start
        // Report the median fare without changing the caller's booking order.
        static String summary(int[] fares) {
            int[] sorted = fares; // @bug
            Arrays.sort(sorted);
            return "median " + sorted[sorted.length / 2] + ", first booking " + fares[0];
        }
        // @code-end
    }

    static class Fixed {
        static String summary(int[] fares) {
            int[] sorted = fares.clone(); // @fix
            Arrays.sort(sorted);
            return "median " + sorted[sorted.length / 2] + ", first booking " + fares[0];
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
        System.out.println("input: summary([450, 120, 300])");
        System.out.println("expected: " + attempt(() -> Fixed.summary(new int[]{450, 120, 300})));
        System.out.println("observed: " + attempt(() -> Buggy.summary(new int[]{450, 120, 300})));
    }
}
