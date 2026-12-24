// FbIo2.java · find-the-bug item fb-io-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbIo2.java
import java.util.Locale;
import java.util.concurrent.Callable;

public class FbIo2 {
    static class Buggy {
        // @code-start
        // The output line: the word "average", a space, then the average fare with exactly two decimals.
        static String averageLine(int[] fares) {
            long total = 0;
            for (int f : fares) total += f;
            double avg = (double) total / fares.length;
            return "average " + avg; // @bug
        }
        // @code-end
    }

    static class Fixed {
        static String averageLine(int[] fares) {
            long total = 0;
            for (int f : fares) total += f;
            double avg = (double) total / fares.length;
            return String.format(Locale.ROOT, "average %.2f", avg); // @fix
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
        int[] fares = {100, 100, 170};
        System.out.println("input: averageLine([100, 100, 170])");
        System.out.println("expected: " + attempt(() -> Fixed.averageLine(fares)));
        System.out.println("observed: " + attempt(() -> Buggy.averageLine(fares)));
    }
}
