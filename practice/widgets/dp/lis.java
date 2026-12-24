// Mirror of the dp/lis engine (src/app/widgets/dp.js): the longest strictly increasing
// subsequence (LeetCode 300). First the O(n^2) table, dp[i] = the longest increasing subsequence
// that ends at index i, with a walk back that rebuilds one LIS; then the O(n log n) method, where
// tails[k] is the smallest value that ends an increasing subsequence of length k + 1 (the
// reference solution of P0300, with Arrays.binarySearch). main checks that both lengths agree.
// Check: node tools/verify-widgets.mjs --only dp/lis
import java.util.*;

class Lis {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            int[] nums = in.ints("nums");
            int slow = lengthOfLIS(nums);
            int fast = lengthOfLISTails(nums);
            if (slow != fast) throw new IllegalStateException("tails give " + fast + ", the table " + slow);
        });
    }

    // @code-start
    static int lengthOfLIS(int[] nums) {
        int n = nums.length;
        Steps.after("Read the input", "n", n); // @step
        int[] dp = new int[n];
        Steps.after("Name the state", "n", n, "dp", dp); // @step
        int best = 0;
        for (int i = 0; i < n; i++) {
            dp[i] = 1;
            for (int j = 0; j < i; j++) {
                if (nums[j] < nums[i] && dp[j] + 1 > dp[i]) {
                    dp[i] = dp[j] + 1;
                }
            }
            best = Math.max(best, dp[i]);
            Steps.after("Fill the table", "i", i, "dp", dp, "best", best); // @step
        }
        int[] seq = new int[best];
        int need = best;
        for (int j = n - 1; j >= 0; j--) {
            if (dp[j] == need && (need == best || nums[j] < seq[need])) {
                need--;
                seq[need] = nums[j];
                Steps.after("Walk back to one LIS", "j", j, "need", need, "seq", seq, "dp", dp); // @step
            }
        }
        Steps.before("Return the answer", "best", best, "seq", seq, "dp", dp); // @step
        return best;
    }

    static int lengthOfLISTails(int[] nums) {
        int[] tails = new int[nums.length];
        int len = 0;
        Steps.after("Build the tails array", "tails", tails, "len", len); // @step
        for (int x : nums) {
            int pos = Arrays.binarySearch(tails, 0, len, x);
            if (pos < 0) {
                pos = -(pos + 1);
            }
            tails[pos] = x;
            Steps.after("Build the tails array", "x", x, "pos", pos, "tails", tails, "len", len); // @step
            if (pos == len) {
                len++;
            }
        }
        Steps.before("Return the length", "tails", tails, "len", len); // @step
        return len;
    }
    // @code-end
}
