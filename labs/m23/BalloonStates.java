import java.util.*;

// Lab investigation for module 23: which state is right for Burst Balloons?
// Compares three methods on every row of up to 5 balloons with numbers 0 to 3:
//   last  - dp over open intervals (l, r), k = the LAST balloon burst between l and r (lesson 23.3);
//   first - dp over closed intervals [i, j], k = the FIRST balloon burst, next to its original neighbours;
//   every - try every burst order (n! orders), the obviously correct oracle.
// Then counts the work each method does on one row of 9 balloons.
// Run: java --source 21 BalloonStates.java
public class BalloonStates {
    static long work;

    static int last(int[] nums) {
        int n = nums.length;
        int[] a = new int[n + 2];
        a[0] = a[n + 1] = 1;
        for (int i = 0; i < n; i++) a[i + 1] = nums[i];
        int[][] dp = new int[n + 2][n + 2];
        for (int w = 2; w <= n + 1; w++)
            for (int l = 0; l + w <= n + 1; l++) {
                int r = l + w;
                for (int k = l + 1; k < r; k++) {
                    work++;
                    dp[l][r] = Math.max(dp[l][r], dp[l][k] + a[l] * a[k] * a[r] + dp[k][r]);
                }
            }
        return dp[0][n + 1];
    }

    static int first(int[] nums) {
        int n = nums.length;
        int[] a = new int[n + 2];
        a[0] = a[n + 1] = 1;
        for (int i = 0; i < n; i++) a[i + 1] = nums[i];
        int[][] dp = new int[n + 2][n + 2];                      // dp[i][j]: balloons i..j, choosing the first burst
        for (int len = 1; len <= n; len++)
            for (int i = 1; i + len - 1 <= n; i++) {
                int j = i + len - 1;
                for (int k = i; k <= j; k++) {
                    work++;
                    dp[i][j] = Math.max(dp[i][j], a[k - 1] * a[k] * a[k + 1] + dp[i][k - 1] + dp[k + 1][j]);
                }
            }
        return dp[1][n];
    }

    static int every(List<Integer> row) {
        int most = 0;
        for (int k = 0; k < row.size(); k++) {
            work++;
            int left = k > 0 ? row.get(k - 1) : 1, right = k + 1 < row.size() ? row.get(k + 1) : 1;
            int coins = left * row.get(k) * right;
            int b = row.remove(k);
            most = Math.max(most, coins + every(row));
            row.add(k, b);
        }
        return most;
    }

    static List<Integer> listOf(int[] a) {
        List<Integer> row = new ArrayList<>();
        for (int x : a) row.add(x);
        return row;
    }

    public static void main(String[] args) {
        int rows = 0, lastWrong = 0, firstWrong = 0;
        String smallest = null;
        for (int n = 1; n <= 5; n++) {
            int total = 1;
            for (int i = 0; i < n; i++) total *= 4;
            for (int code = 0; code < total; code++) {
                int[] nums = new int[n];
                for (int i = 0, c = code; i < n; i++, c /= 4) nums[i] = c % 4;
                int truth = every(listOf(nums));
                rows++;
                if (last(nums) != truth) lastWrong++;
                int f = first(nums);
                if (f != truth) {
                    firstWrong++;
                    if (smallest == null) smallest = Arrays.toString(nums) + ": first-burst table " + f + ", best " + truth;
                }
            }
        }
        System.out.println("rows of 1 to 5 balloons with numbers 0 to 3: " + rows);
        System.out.println("last-burst table wrong on " + lastWrong + " rows");
        System.out.println("first-burst table wrong on " + firstWrong + " rows; first: " + smallest);
        int[] nine = {3, 1, 5, 8, 2, 7, 4, 6, 9};
        work = 0; int x = last(nine); long wLast = work;
        work = 0; int y = first(nine); long wFirst = work;
        work = 0; int z = every(listOf(nine)); long wEvery = work;
        System.out.println("9 balloons: last " + x + " in " + wLast + " steps, first " + y + " in " + wFirst + " steps, every order " + z + " in " + wEvery + " steps");
    }
}
