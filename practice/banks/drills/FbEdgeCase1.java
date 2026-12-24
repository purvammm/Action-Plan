// FbEdgeCase1.java · find-the-bug item fb-edge-case-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbEdgeCase1.java
import java.util.concurrent.Callable;

public class FbEdgeCase1 {
    static class Buggy {
        // @code-start
        // Longest run of identical consecutive coach types in the formation (0 for an empty string).
        static int longestRun(String coaches) {
            int best = 0, run = 1; // @bug
            for (int i = 1; i < coaches.length(); i++) {
                run = coaches.charAt(i) == coaches.charAt(i - 1) ? run + 1 : 1;
                best = Math.max(best, run);
            }
            return best;
        }
        // @code-end
    }

    static class Fixed {
        static int longestRun(String coaches) {
            int best = coaches.isEmpty() ? 0 : 1, run = 1; // @fix
            for (int i = 1; i < coaches.length(); i++) {
                run = coaches.charAt(i) == coaches.charAt(i - 1) ? run + 1 : 1;
                best = Math.max(best, run);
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
        System.out.println("input: longestRun(\"S\")");
        System.out.println("expected: " + attempt(() -> Fixed.longestRun("S")));
        System.out.println("observed: " + attempt(() -> Buggy.longestRun("S")));
    }
}
