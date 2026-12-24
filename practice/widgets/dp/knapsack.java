// Mirror of the dp/knapsack engine (src/app/widgets/dp.js): the 0/1 knapsack table, items by
// capacity. dp[i][w] is the best value from the first i items within capacity w; each cell skips
// item i - 1 or, when it fits, takes it. Then the walk back to the chosen items, and the
// space-reduced version with one row filled from right to left. main checks both answers agree.
// Check: node tools/verify-widgets.mjs --only dp/knapsack
import java.util.*;

class Knapsack {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            int[] weights = in.ints("weights"), values = in.ints("values");
            int capacity = in.integer("capacity");
            int table = knapsack(weights, values, capacity);
            int row = knapsackOneRow(weights, values, capacity);
            if (table != row) throw new IllegalStateException("one row gives " + row + ", the table " + table);
        });
    }

    // @code-start
    static int knapsack(int[] weights, int[] values, int capacity) {
        int n = weights.length;
        Steps.after("Read the input", "n", n, "capacity", capacity); // @step
        int[][] dp = new int[n + 1][capacity + 1];
        Steps.after("Name the state", "n", n, "capacity", capacity, "dp", dp); // @step
        for (int i = 1; i <= n; i++) {
            for (int w = 0; w <= capacity; w++) {
                int skip = dp[i - 1][w];
                dp[i][w] = skip;
                if (weights[i - 1] > w) Steps.after("Fill the table", "i", i, "w", w, "skip", skip, "dp", dp); // @step
                if (weights[i - 1] <= w) {
                    int take = values[i - 1] + dp[i - 1][w - weights[i - 1]];
                    dp[i][w] = Math.max(skip, take);
                    Steps.after("Fill the table", "i", i, "w", w, "take", take, "skip", skip, "dp", dp); // @step
                }
            }
        }
        List<Integer> items = new ArrayList<>();
        int w = capacity;
        Steps.after("Walk back to the items", "w", w, "items", items, "dp", dp); // @step
        for (int i = n; i >= 1; i--) {
            boolean taken = dp[i][w] != dp[i - 1][w];
            Steps.after("Walk back to the items", "i", i, "w", w, "taken", taken, "items", items, "dp", dp); // @step
            if (taken) {
                items.add(i - 1);
                w -= weights[i - 1];
                Steps.after("Walk back to the items", "i", i, "w", w, "taken", taken, "items", items, "dp", dp); // @step
            }
        }
        Steps.before("Return the answer", "w", w, "items", items, "dp", dp); // @step
        return dp[n][capacity];
    }

    static int knapsackOneRow(int[] weights, int[] values, int capacity) {
        int[] best = new int[capacity + 1];
        for (int i = 0; i < weights.length; i++) {
            for (int w = capacity; w >= weights[i]; w--) {
                best[w] = Math.max(best[w], values[i] + best[w - weights[i]]);
            }
        }
        Steps.before("Keep only one row", "best", best); // @step
        return best[capacity];
    }
    // @code-end
}
