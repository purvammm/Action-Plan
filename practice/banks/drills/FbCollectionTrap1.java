// FbCollectionTrap1.java · find-the-bug item fb-collection-trap-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbCollectionTrap1.java
import java.util.*;
import java.util.concurrent.Callable;

public class FbCollectionTrap1 {
    static class Buggy {
        // @code-start
        // Did two days have exactly the same number of bookings on every train?
        static boolean sameCounts(Map<String, Integer> a, Map<String, Integer> b) {
            if (!a.keySet().equals(b.keySet())) return false;
            for (String train : a.keySet())
                if (a.get(train) != b.get(train)) return false; // @bug
            return true;
        }
        // @code-end
    }

    static class Fixed {
        static boolean sameCounts(Map<String, Integer> a, Map<String, Integer> b) {
            if (!a.keySet().equals(b.keySet())) return false;
            for (String train : a.keySet())
                if (!a.get(train).equals(b.get(train))) return false; // @fix
            return true;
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
        Map<String, Integer> monday = new HashMap<>(), tuesday = new HashMap<>();
        monday.put("12951", 300);
        monday.put("12952", 45);
        tuesday.put("12951", 300);
        tuesday.put("12952", 45);
        System.out.println("input: sameCounts({12951=300, 12952=45}, {12951=300, 12952=45})");
        System.out.println("expected: " + attempt(() -> Fixed.sameCounts(monday, tuesday)));
        System.out.println("observed: " + attempt(() -> Buggy.sameCounts(monday, tuesday)));
    }
}
