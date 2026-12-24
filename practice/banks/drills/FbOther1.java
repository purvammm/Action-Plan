// FbOther1.java · find-the-bug item fb-other-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbOther1.java
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.Callable;

public class FbOther1 {
    static class Buggy {
        // @code-start
        // How many different (from, to) journeys are in the log? Station codes have 1 to 4 letters.
        static int differentJourneys(String[][] journeys) {
            Set<String> seen = new HashSet<>();
            for (String[] j : journeys) seen.add(j[0] + j[1]); // @bug
            return seen.size();
        }
        // @code-end
    }

    static class Fixed {
        static int differentJourneys(String[][] journeys) {
            Set<String> seen = new HashSet<>();
            for (String[] j : journeys) seen.add(j[0] + "|" + j[1]); // @fix
            return seen.size();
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
        String[][] log = {{"AB", "C"}, {"A", "BC"}, {"AB", "C"}};
        System.out.println("input: differentJourneys([[AB, C], [A, BC], [AB, C]])");
        System.out.println("expected: " + attempt(() -> Fixed.differentJourneys(log)));
        System.out.println("observed: " + attempt(() -> Buggy.differentJourneys(log)));
    }
}
