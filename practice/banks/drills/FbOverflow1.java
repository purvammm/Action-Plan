// FbOverflow1.java · find-the-bug item fb-overflow-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbOverflow1.java
import java.util.concurrent.Callable;

public class FbOverflow1 {
    static class Buggy {
        // @code-start
        // Total revenue (in paise, up to 2 * 10^9 a day) of days l..r inclusive, from a prefix array.
        static long rangeTotal(int[] revenue, int l, int r) {
            int[] prefix = new int[revenue.length + 1]; // @bug
            for (int i = 0; i < revenue.length; i++) prefix[i + 1] = prefix[i] + revenue[i];
            return prefix[r + 1] - prefix[l];
        }
        // @code-end
    }

    static class Fixed {
        static long rangeTotal(int[] revenue, int l, int r) {
            long[] prefix = new long[revenue.length + 1]; // @fix
            for (int i = 0; i < revenue.length; i++) prefix[i + 1] = prefix[i] + revenue[i];
            return prefix[r + 1] - prefix[l];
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
        int[] revenue = {2_000_000_000, 1_500_000_000, 1_000_000_000};
        System.out.println("input: rangeTotal([2000000000, 1500000000, 1000000000], 0, 2)");
        System.out.println("expected: " + attempt(() -> Fixed.rangeTotal(revenue, 0, 2)));
        System.out.println("observed: " + attempt(() -> Buggy.rangeTotal(revenue, 0, 2)));
    }
}
