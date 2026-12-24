// FbModulo1.java · find-the-bug item fb-modulo-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbModulo1.java
import java.util.concurrent.Callable;

public class FbModulo1 {
    static final String[] DAYS = {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"};

    static class Buggy {
        // @code-start
        // static final String[] DAYS = {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"};
        // The weekday `shift` days after `today` (0 = Mon, 6 = Sun); shift may be negative.
        static String dayAfter(int today, int shift) {
            return DAYS[(today + shift) % 7]; // @bug
        }
        // @code-end
    }

    static class Fixed {
        static String dayAfter(int today, int shift) {
            return DAYS[Math.floorMod(today + shift, 7)]; // @fix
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
        System.out.println("input: dayAfter(1, -3)");
        System.out.println("expected: " + attempt(() -> Fixed.dayAfter(1, -3)));
        System.out.println("observed: " + attempt(() -> Buggy.dayAfter(1, -3)));
    }
}
