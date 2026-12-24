// FbOverflow4.java · find-the-bug item fb-overflow-4 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbOverflow4.java
import java.util.concurrent.Callable;

public class FbOverflow4 {
    static class Buggy {
        // @code-start
        // Bitmask of the stations (numbered 0 to 59) that a season pass covers.
        static long coverMask(int[] stations) {
            long mask = 0;
            for (int s : stations) mask |= 1 << s; // @bug
            return mask;
        }
        // @code-end
    }

    static class Fixed {
        static long coverMask(int[] stations) {
            long mask = 0;
            for (int s : stations) mask |= 1L << s; // @fix
            return mask;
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
        int[] stations = {3, 40};
        System.out.println("input: coverMask([3, 40])");
        System.out.println("expected: " + attempt(() -> Fixed.coverMask(stations)));
        System.out.println("observed: " + attempt(() -> Buggy.coverMask(stations)));
    }
}
