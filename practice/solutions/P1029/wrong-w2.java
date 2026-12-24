// Wrong version w2 of P1029: Booking the cheapest single fare first (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int twoCitySchedCost(int[][] costs) {
        int m = costs.length, n = m / 2;
        List<int[]> options = new ArrayList<>();                     // {fare, person, city}
        for (int i = 0; i < m; i++) {
            options.add(new int[]{costs[i][0], i, 0});
            options.add(new int[]{costs[i][1], i, 1});
        }
        options.sort(Comparator.comparingInt(o -> o[0]));            // the cheapest fare anywhere first
        boolean[] placed = new boolean[m];
        int[] seats = {n, n};
        int total = 0;
        for (int[] o : options) {
            if (placed[o[1]] || seats[o[2]] == 0) continue;
            placed[o[1]] = true;
            seats[o[2]]--;
            total += o[0];
        }
        return total;
    }
}
