// Wrong version w1 of P0135: Giving candies in one pass from the left (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int candy(int[] ratings) {
        int n = ratings.length;
        int[] candies = new int[n];
        Arrays.fill(candies, 1);                                  // everyone gets at least one
        // Left pass invariant: candies[0..i] = the length of the rising run of ratings that ends at each child.
        for (int i = 1; i < n; i++) {
            if (ratings[i] > ratings[i - 1]) candies[i] = candies[i - 1] + 1;
        }
        int total = 0;                                            // at most 2 * 10^8, fits in an int
        for (int c : candies) total += c;
        return total;
    }
}
