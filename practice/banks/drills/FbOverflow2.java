// FbOverflow2.java · find-the-bug item fb-overflow-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbOverflow2.java
import java.util.concurrent.Callable;

public class FbOverflow2 {
    static final int MOD = 1_000_000_007;

    static class Buggy {
        // @code-start
        // base^exp modulo MOD = 1_000_000_007, by repeated squaring.
        static int power(int base, int exp) {
            int result = 1;
            base %= MOD;
            while (exp > 0) {
                if ((exp & 1) == 1) result = result * base % MOD; // @bug
                base = (int) ((long) base * base % MOD);
                exp >>= 1;
            }
            return result;
        }
        // @code-end
    }

    static class Fixed {
        static int power(int base, int exp) {
            int result = 1;
            base %= MOD;
            while (exp > 0) {
                if ((exp & 1) == 1) result = (int) ((long) result * base % MOD); // @fix
                base = (int) ((long) base * base % MOD);
                exp >>= 1;
            }
            return result;
        }
    }

    static long slowPower(int base, int exp) {   // an oracle: one multiplication at a time, in long
        long r = 1;
        for (int i = 0; i < exp; i++) r = r * base % MOD;
        return r;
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
        System.out.println("input: power(3, 200)");
        System.out.println("expected: " + attempt(() -> Fixed.power(3, 200)));
        System.out.println("observed: " + attempt(() -> Buggy.power(3, 200)));
        if (Fixed.power(3, 200) != slowPower(3, 200)) throw new AssertionError("the fixed version disagrees with the oracle");
    }
}
