// FbContract1.java · find-the-bug item fb-contract-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbContract1.java
import java.util.*;
import java.util.concurrent.Callable;

public class FbContract1 {
    static class Buggy {
        // @code-start
        // Return the PNRs in booking order, each one once.
        static List<String> uniqueInOrder(List<String> pnrs) {
            Set<String> seen = new HashSet<>(); // @bug
            seen.addAll(pnrs);
            return new ArrayList<>(seen);
        }
        // @code-end
    }

    static class Fixed {
        static List<String> uniqueInOrder(List<String> pnrs) {
            Set<String> seen = new LinkedHashSet<>(); // @fix
            seen.addAll(pnrs);
            return new ArrayList<>(seen);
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
        List<String> log = List.of("8812", "1043", "8812", "5521");
        System.out.println("input: uniqueInOrder(" + log + ")");
        System.out.println("expected: " + attempt(() -> Fixed.uniqueInOrder(log)));
        System.out.println("observed: " + attempt(() -> Buggy.uniqueInOrder(log)));
    }
}
