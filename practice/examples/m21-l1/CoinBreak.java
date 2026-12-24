import java.util.*;

// Lesson 21.1 · Try it: where does "largest coin first" first fail for these coin sets?
public class CoinBreak {
    static int greedy(int[] descending, int amount) {
        int pieces = 0;
        for (int c : descending) { pieces += amount / c; amount %= c; }
        return pieces;
    }

    static int fewest(int[] coins, int amount) {
        int[] best = new int[amount + 1];
        Arrays.fill(best, Integer.MAX_VALUE);
        best[0] = 0;
        for (int a = 1; a <= amount; a++)
            for (int c : coins) if (c <= a && best[a - c] != Integer.MAX_VALUE) best[a] = Math.min(best[a], best[a - c] + 1);
        return best[amount];
    }

    public static void main(String[] args) {
        int[] tokens = {4, 3, 1};
        System.out.println("tokens [4, 3, 1], amount 10: greedy " + greedy(tokens, 10) + ", best " + fewest(tokens, 10));
        int[] coins = {9, 6, 5, 1};
        for (int a = 1; ; a++)
            if (greedy(coins, a) != fewest(coins, a)) {
                System.out.println("coins [9, 6, 5, 1]: first failure at " + a + ": greedy " + greedy(coins, a) + ", best " + fewest(coins, a));
                break;
            }
    }
}
