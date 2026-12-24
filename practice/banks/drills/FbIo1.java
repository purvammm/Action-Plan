// FbIo1.java · find-the-bug item fb-io-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbIo1.java
import java.util.concurrent.Callable;

public class FbIo1 {
    static class Buggy {
        // @code-start
        // One input line holds two whole numbers, separated by spaces: coaches and seats per coach.
        static int totalSeats(String line) {
            String[] parts = line.split(" "); // @bug
            return Integer.parseInt(parts[0]) * Integer.parseInt(parts[1]);
        }
        // @code-end
    }

    static class Fixed {
        static int totalSeats(String line) {
            String[] parts = line.trim().split("\\s+"); // @fix
            return Integer.parseInt(parts[0]) * Integer.parseInt(parts[1]);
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
        String line = "18  72";
        System.out.println("input: totalSeats(\"18  72\")   (two spaces)");
        System.out.println("expected: " + attempt(() -> Fixed.totalSeats(line)));
        System.out.println("observed: " + attempt(() -> Buggy.totalSeats(line)));
    }
}
