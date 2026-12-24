// FbOverflow3.java · find-the-bug item fb-overflow-3 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbOverflow3.java
import java.util.concurrent.Callable;

public class FbOverflow3 {
    static class Buggy {
        // @code-start
        // Which of the 10 booking servers (0..9) handles this passenger id.
        static int server(String passengerId) {
            return Math.abs(passengerId.hashCode()) % 10; // @bug
        }
        // @code-end
    }

    static class Fixed {
        static int server(String passengerId) {
            return Math.floorMod(passengerId.hashCode(), 10); // @fix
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
        String id = "polygenelubricants";
        System.out.println("input: server(\"" + id + "\")   (its hashCode() is " + id.hashCode() + ")");
        System.out.println("expected: " + attempt(() -> Fixed.server(id)));
        System.out.println("observed: " + attempt(() -> Buggy.server(id)));
    }
}
