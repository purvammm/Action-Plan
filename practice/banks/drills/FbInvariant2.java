// FbInvariant2.java · find-the-bug item fb-invariant-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbInvariant2.java
import java.util.concurrent.Callable;

public class FbInvariant2 {
    static class Buggy {
        // @code-start
        // Side of the smallest square block of seats (side x side) that holds at least `need` passengers.
        static int smallestSide(int need) {
            int lo = 1, hi = need;   // the answer is always in [lo, hi]
            while (lo < hi) {
                int mid = lo + (hi - lo) / 2;
                if ((long) mid * mid >= need) hi = mid - 1; // @bug
                else lo = mid + 1;
            }
            return lo;
        }
        // @code-end
    }

    static class Fixed {
        static int smallestSide(int need) {
            int lo = 1, hi = need;
            while (lo < hi) {
                int mid = lo + (hi - lo) / 2;
                if ((long) mid * mid >= need) hi = mid; // @fix
                else lo = mid + 1;
            }
            return lo;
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
        System.out.println("input: smallestSide(16)");
        System.out.println("expected: " + attempt(() -> Fixed.smallestSide(16)));
        System.out.println("observed: " + attempt(() -> Buggy.smallestSide(16)));
    }
}
