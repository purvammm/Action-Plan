// FbUpdateOrder2.java · find-the-bug item fb-update-order-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbUpdateOrder2.java
import java.util.concurrent.Callable;

public class FbUpdateOrder2 {
    static class Buggy {
        // @code-start
        // Best total value of freight bundles with total weight at most cap; each bundle is loaded at most once.
        static int bestLoad(int[] weight, int[] value, int cap) {
            int[] dp = new int[cap + 1];   // dp[c] = best value within capacity c, using the bundles so far
            for (int i = 0; i < weight.length; i++)
                for (int c = weight[i]; c <= cap; c++) // @bug
                    dp[c] = Math.max(dp[c], dp[c - weight[i]] + value[i]);
            return dp[cap];
        }
        // @code-end
    }

    static class Fixed {
        static int bestLoad(int[] weight, int[] value, int cap) {
            int[] dp = new int[cap + 1];
            for (int i = 0; i < weight.length; i++)
                for (int c = cap; c >= weight[i]; c--) // @fix
                    dp[c] = Math.max(dp[c], dp[c - weight[i]] + value[i]);
            return dp[cap];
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
        int[] w = {2, 3}, v = {3, 4};
        System.out.println("input: bestLoad(weight = [2, 3], value = [3, 4], cap = 4)");
        System.out.println("expected: " + attempt(() -> Fixed.bestLoad(w, v, 4)));
        System.out.println("observed: " + attempt(() -> Buggy.bestLoad(w, v, 4)));
    }
}
