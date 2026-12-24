// FbRecursion1.java · find-the-bug item fb-recursion-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbRecursion1.java
import java.util.List;
import java.util.concurrent.Callable;

public class FbRecursion1 {
    record Zone(String name, List<Zone> children) {}

    static class Buggy {
        // @code-start
        // record Zone(String name, List<Zone> children) {}
        // Number of zones in this zone's subtree, the zone itself included.
        static int size(Zone z) {
            int total = 1;
            for (Zone child : z.children()) size(child); // @bug
            return total;
        }
        // @code-end
    }

    static class Fixed {
        static int size(Zone z) {
            int total = 1;
            for (Zone child : z.children()) total += size(child); // @fix
            return total;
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
        Zone north = new Zone("North", List.of(
                new Zone("Delhi", List.of(new Zone("Delhi Cantt", List.of()))),
                new Zone("Ambala", List.of()),
                new Zone("Firozpur", List.of())));
        System.out.println("input: size(North), where North has Delhi (with Delhi Cantt), Ambala and Firozpur below it");
        System.out.println("expected: " + attempt(() -> Fixed.size(north)));
        System.out.println("observed: " + attempt(() -> Buggy.size(north)));
    }
}
