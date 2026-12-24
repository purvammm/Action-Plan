// Wrong version w4 of RS16: Every subset, with a set to drop repeats (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<Integer>> couponCombinations(int[] coupons, int fare) {
        int[] values = coupons.clone();
        Arrays.sort(values);
        Set<List<Integer>> found = new HashSet<>();               // removes repeated combinations
        choose(values, 0, fare, new ArrayList<>(), found);
        return new ArrayList<>(found);
    }

    private void choose(int[] values, int start, int remaining, List<Integer> chosen, Set<List<Integer>> found) {
        if (remaining == 0) { found.add(new ArrayList<>(chosen)); return; }
        for (int i = start; i < values.length; i++) {
            if (values[i] > remaining) break;
            chosen.add(values[i]);
            choose(values, i + 1, remaining - values[i], chosen, found);
            chosen.remove(chosen.size() - 1);
        }
    }
}
