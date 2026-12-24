import java.util.*;

class Solution {
    public int candy(int[] ratings) {
        int n = ratings.length;
        int[] candies = new int[n];
        Arrays.fill(candies, 1);                                  // everyone gets at least one
        // Left pass invariant: candies[0..i] = the length of the rising run of ratings that ends at each child.
        for (int i = 1; i < n; i++) {
            if (ratings[i] > ratings[i - 1]) candies[i] = candies[i - 1] + 1;
            Trace.row("pass", "left", "i", i, "ratings[i]", ratings[i], "candies", candies.clone()); // @trace
        }
        // Right pass invariant: candies[i..n-1] = max(rise ending at the child, fall starting at the child).
        for (int i = n - 2; i >= 0; i--) {
            if (ratings[i] > ratings[i + 1]) candies[i] = Math.max(candies[i], candies[i + 1] + 1);
            Trace.row("pass", "right", "i", i, "ratings[i]", ratings[i], "candies", candies.clone()); // @trace
        }
        int total = 0;                                            // at most 2 * 10^8, fits in an int
        for (int c : candies) total += c;
        return total;
    }
}
