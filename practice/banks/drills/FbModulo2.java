// FbModulo2.java · find-the-bug item fb-modulo-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbModulo2.java
import java.util.concurrent.Callable;

public class FbModulo2 {
    static class Buggy {
        // @code-start
        // Coaches needed for all the passengers, at 72 seats per coach.
        static int coachesNeeded(int passengers) {
            return (int) Math.ceil(passengers / 72); // @bug
        }
        // @code-end
    }

    static class Fixed {
        static int coachesNeeded(int passengers) {
            return (passengers + 71) / 72; // @fix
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
        System.out.println("input: coachesNeeded(150)");
        System.out.println("expected: " + attempt(() -> Fixed.coachesNeeded(150)));
        System.out.println("observed: " + attempt(() -> Buggy.coachesNeeded(150)));
    }
}
