public class TrGreedy1 {
    // Fewest fare tokens that add up to the amount; token values are listed largest first.
    static int greedy(int[] coins, int amount) {
        int count = 0;
        for (int c : coins) {
            count += amount / c;
            amount %= c;
        }
        return count;
    }

    static int dp(int[] coins, int amount) {
        int[] best = new int[amount + 1];
        for (int a = 1; a <= amount; a++) {
            best[a] = Integer.MAX_VALUE;
            for (int c : coins) if (c <= a && best[a - c] != Integer.MAX_VALUE) best[a] = Math.min(best[a], best[a - c] + 1);
        }
        return best[amount];
    }

    public static void main(String[] args) {
        int[] tokens = {4, 3, 1};
        System.out.println(greedy(tokens, 6) + " " + dp(tokens, 6));
        System.out.println(greedy(tokens, 8) + " " + dp(tokens, 8));
    }
}
