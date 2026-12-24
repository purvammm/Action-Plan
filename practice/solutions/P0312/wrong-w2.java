// Wrong version w2 of P0312: Bursting the smallest balloon first (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int maxCoins(int[] nums) {
        List<Integer> row = new ArrayList<>();
        for (int x : nums) row.add(x);
        int total = 0;
        while (!row.isEmpty()) {
            int k = 0;
            for (int i = 1; i < row.size(); i++) if (row.get(i) < row.get(k)) k = i;   // the smallest balloon
            int left = k > 0 ? row.get(k - 1) : 1, right = k + 1 < row.size() ? row.get(k + 1) : 1;
            total += left * row.get(k) * right;
            row.remove(k);
        }
        return total;
    }
}
