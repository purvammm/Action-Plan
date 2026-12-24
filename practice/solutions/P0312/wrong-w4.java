// Wrong version w4 of P0312: Trying every burst order (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int maxCoins(int[] nums) {
        List<Integer> row = new ArrayList<>();
        for (int x : nums) row.add(x);
        return best(row);
    }

    private int best(List<Integer> row) {                     // try every balloon as the next one
        int most = 0;
        for (int k = 0; k < row.size(); k++) {
            int left = k > 0 ? row.get(k - 1) : 1, right = k + 1 < row.size() ? row.get(k + 1) : 1;
            int coins = left * row.get(k) * right;
            int burst = row.remove(k);
            most = Math.max(most, coins + best(row));
            row.add(k, burst);                                  // put it back
        }
        return most;
    }
}
