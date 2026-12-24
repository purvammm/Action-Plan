import java.util.*;

public class TicketPlan {
    // A Rail Saathi line has stations 0..n. From station i you can buy a ticket for 1, 2 or 3 stops;
    // fare[i][k - 1] is the price in rupees of a k-stop ticket bought at station i.
    // Question: the least total fare from station 0 to station n, and the tickets that achieve it.
    static int[][] fare;
    static int n;
    static long calls;
    static final int INF = Integer.MAX_VALUE / 2;   // "no plan": adding a fare to it cannot overflow

    // State: best(i) = the least total fare to travel from station 0 to station i.
    // Transition: the last ticket of a plan that ends at i starts at i - k, so
    // best(i) = min over k = 1..3 with k <= i of best(i - k) + fare[i - k][k - 1].
    static int plain(int i) {
        calls++;
        if (i == 0) return 0;                        // base case: no travel, no fare
        int best = INF;
        for (int k = 1; k <= 3 && k <= i; k++) best = Math.min(best, plain(i - k) + fare[i - k][k - 1]);
        return best;
    }

    static int[] memo;                               // memo[i] == -1: not computed yet
    static int memoised(int i) {
        calls++;
        if (i == 0) return 0;
        if (memo[i] != -1) return memo[i];
        int best = INF;
        for (int k = 1; k <= 3 && k <= i; k++) best = Math.min(best, memoised(i - k) + fare[i - k][k - 1]);
        memo[i] = best;
        return best;
    }

    public static void main(String[] args) {
        fare = new int[][] {
            {12, 22, 40}, {11, 20, 26}, {10, 25, 31}, {14, 19, 30},
            {9, 24, 33}, {13, 21, 29}, {12, 18, 30}, {10, 20, 30}
        };
        n = fare.length;                             // stations 0..8
        System.out.println("Line 0.." + n + ", fares for tickets of 1, 2 and 3 stops from each station");

        calls = 0;
        int a = plain(n);
        System.out.println("plain recursion: Rs " + a + " in " + calls + " calls");

        memo = new int[n + 1];
        Arrays.fill(memo, -1);
        calls = 0;
        int b = memoised(n);
        System.out.println("memoised:        Rs " + b + " in " + calls + " calls");

        // Bottom-up: every best[i] reads only smaller indices, so fill i = 1, 2, ..., n.
        int[] best = new int[n + 1];
        int[] choice = new int[n + 1];               // choice[i] = stops on the last ticket of a best plan to i
        Arrays.fill(best, INF);
        best[0] = 0;
        for (int i = 1; i <= n; i++) {
            for (int k = 1; k <= 3 && k <= i; k++) {
                int candidate = best[i - k] + fare[i - k][k - 1];
                if (candidate < best[i]) {
                    best[i] = candidate;
                    choice[i] = k;
                }
            }
        }
        System.out.println("table:           best = " + Arrays.toString(best));
        System.out.println("                 choice = " + Arrays.toString(choice));

        // Reconstruction: walk back from the answer, one stored choice at a time.
        Deque<String> plan = new ArrayDeque<>();
        for (int i = n; i > 0; i -= choice[i]) {
            int from = i - choice[i];
            plan.addFirst(from + " -> " + i + " (Rs " + fare[from][choice[i] - 1] + ")");
        }
        System.out.println("tickets:         " + String.join(", ", plan));

        // Space reduction: best[i] reads only the three cells before it.
        int b3 = INF, b2 = INF, b1 = 0;              // best[i - 3], best[i - 2], best[i - 1]
        for (int i = 1; i <= n; i++) {
            int cur = b1 + fare[i - 1][0];
            if (i >= 2) cur = Math.min(cur, b2 + fare[i - 2][1]);
            if (i >= 3) cur = Math.min(cur, b3 + fare[i - 3][2]);
            b3 = b2; b2 = b1; b1 = cur;
        }
        System.out.println("three variables: Rs " + b1);

        // A longer line: the plain recursion repeats whole subtrees, the memo computes each station once.
        n = 25;
        fare = new int[n][3];
        for (int i = 0; i < n; i++) for (int k = 1; k <= 3; k++) fare[i][k - 1] = 10 * k + (7 * i + 3 * k) % 9;
        calls = 0;
        int p = plain(n);
        long plainCalls = calls;
        memo = new int[n + 1];
        Arrays.fill(memo, -1);
        calls = 0;
        int q = memoised(n);
        System.out.println("Line 0..25: plain Rs " + p + " in " + plainCalls + " calls; memoised Rs " + q + " in " + calls + " calls");
    }
}
