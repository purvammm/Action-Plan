// Try it: the most coins for the balloons 2, 4, 3, by the last-balloon table and by every burst order.
import java.util.*;

public class Balloons {
    static int table(int[] nums) {
        int n = nums.length;
        int[] a = new int[n + 2];
        a[0] = a[n + 1] = 1;                                     // walls of value 1
        for (int i = 0; i < n; i++) a[i + 1] = nums[i];
        int[][] dp = new int[n + 2][n + 2];                      // dp[l][r]: burst everything strictly between l and r
        for (int w = 2; w <= n + 1; w++)
            for (int l = 0; l + w <= n + 1; l++) {
                int r = l + w;
                for (int k = l + 1; k < r; k++)                  // k bursts last, next to l and r
                    dp[l][r] = Math.max(dp[l][r], dp[l][k] + a[l] * a[k] * a[r] + dp[k][r]);
            }
        return dp[0][n + 1];
    }

    static int everyOrder(List<Integer> row) {
        int most = 0;
        for (int k = 0; k < row.size(); k++) {
            int left = k > 0 ? row.get(k - 1) : 1, right = k + 1 < row.size() ? row.get(k + 1) : 1;
            int coins = left * row.get(k) * right;
            int b = row.remove(k);
            most = Math.max(most, coins + everyOrder(row));
            row.add(k, b);
        }
        return most;
    }

    public static void main(String[] args) {
        int[] nums = {2, 4, 3};
        List<Integer> row = new ArrayList<>();
        for (int x : nums) row.add(x);
        System.out.println("table " + table(nums) + ", every order " + everyOrder(row));
    }
}
