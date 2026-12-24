import java.util.HashMap;
import java.util.Map;

public class PairCount {
    // Pairs i < j with nums[i] + nums[j] == target.
    static long queryFirst(int[] nums, int target) {
        Map<Integer, Integer> count = new HashMap<>();
        long pairs = 0;
        for (int x : nums) {
            pairs += count.getOrDefault(target - x, 0);   // partners among the earlier elements only
            count.merge(x, 1, Integer::sum);
        }
        return pairs;
    }

    // The same two lines in the other order: x is counted before it looks for partners.
    static long insertFirst(int[] nums, int target) {
        Map<Integer, Integer> count = new HashMap<>();
        long pairs = 0;
        for (int x : nums) {
            count.merge(x, 1, Integer::sum);
            pairs += count.getOrDefault(target - x, 0);
        }
        return pairs;
    }

    // Two Sum with the insert before the lookup: an element can find itself.
    static int[] twoSumInsertFirst(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            seen.put(nums[i], i);
            Integer j = seen.get(target - nums[i]);
            if (j != null) return new int[]{j, i};
        }
        return new int[]{-1, -1};
    }

    public static void main(String[] args) {
        int[] nums = {3, 3, 3};
        System.out.println("query, then insert: " + queryFirst(nums, 6));
        System.out.println("insert, then query: " + insertFirst(nums, 6));
        System.out.println("Two Sum, insert first, [-2, -2], -4: " + java.util.Arrays.toString(twoSumInsertFirst(new int[]{-2, -2}, -4)));
    }
}
