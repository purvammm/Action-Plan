import java.util.*;

// Lesson 17.2, try it: the skip rule with i > start (correct) and with i > 0 (the common slip),
// on a sorted input with a repeated value.
public class SkipRule {
    static void subsets(int[] nums, int start, List<Integer> path, List<List<Integer>> out, boolean fromStart) {
        out.add(new ArrayList<>(path));
        for (int i = start; i < nums.length; i++) {
            boolean repeat = nums[i] == (i > 0 ? nums[i - 1] : Integer.MIN_VALUE);
            if (fromStart ? (i > start && repeat) : (i > 0 && repeat)) continue;   // the skip rule
            path.add(nums[i]);
            subsets(nums, i + 1, path, out, fromStart);
            path.remove(path.size() - 1);
        }
    }

    public static void main(String[] args) {
        int[] nums = {1, 2, 2};                          // sorted, so equal values are neighbours
        for (boolean fromStart : new boolean[]{true, false}) {
            List<List<Integer>> out = new ArrayList<>();
            subsets(nums, 0, new ArrayList<>(), out, fromStart);
            System.out.println((fromStart ? "i > start: " : "i > 0:     ") + out);
        }
    }
}
