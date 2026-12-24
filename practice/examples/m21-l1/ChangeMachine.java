import java.util.*;

// Lesson 21.1 · Rail Saathi's ticket machine returns change with as few coins and notes as it can.
// The greedy rule: always hand out the largest denomination that still fits. Is that always the
// fewest pieces? A DP over every amount gives the true minimum to compare with.
public class ChangeMachine {
    static int greedy(int[] descending, int amount, List<Integer> used) {
        int pieces = 0;
        for (int c : descending)
            while (amount >= c) { amount -= c; pieces++; used.add(c); }
        return pieces;
    }

    // best[a] = the fewest pieces that make a; from[a] = the last piece of one such way.
    static int[][] fewest(int[] coins, int max) {
        int[] best = new int[max + 1], from = new int[max + 1];
        Arrays.fill(best, Integer.MAX_VALUE);
        best[0] = 0;
        for (int a = 1; a <= max; a++)
            for (int c : coins)
                if (c <= a && best[a - c] != Integer.MAX_VALUE && best[a - c] + 1 < best[a]) { best[a] = best[a - c] + 1; from[a] = c; }
        return new int[][]{best, from};
    }

    static String join(List<Integer> pieces) {
        StringBuilder sb = new StringBuilder();
        for (int p : pieces) sb.append(sb.isEmpty() ? "" : " + ").append(p);
        return sb.toString();
    }

    static void check(String label, int[] descending, int limit) {
        int[][] dp = fewest(descending, limit);
        int failures = 0, first = -1;
        for (int a = 1; a <= limit; a++) {
            if (greedy(descending, a, new ArrayList<>()) != dp[0][a]) { failures++; if (first < 0) first = a; }
        }
        if (failures == 0) {
            System.out.println(label + " " + Arrays.toString(descending) + ": greedy is optimal for every amount from 1 to " + limit);
            return;
        }
        System.out.println(label + " " + Arrays.toString(descending) + ": greedy is wrong for " + failures + " of the amounts 1 to " + limit);
        List<Integer> g = new ArrayList<>(), b = new ArrayList<>();
        greedy(descending, first, g);
        for (int a = first; a > 0; a -= dp[1][a]) b.add(dp[1][a]);
        System.out.println("  first failure at " + first + ": greedy " + join(g) + " (" + g.size() + " pieces), best " + join(b) + " (" + b.size() + " pieces)");
    }

    public static void main(String[] args) {
        int[] rupees = {500, 200, 100, 50, 20, 10, 5, 2, 1};
        check("Rs coins and notes", rupees, 699);
        System.out.println("  (Kozen and Zaks: a failure, if there were one, would come below 500 + 200 = 700)");
        check("canteen tokens", new int[]{4, 3, 1}, 100);
    }
}
