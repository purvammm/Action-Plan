import java.util.*;

class Brute {
    // Count every value in a HashMap and return the one seen once: O(n) time, O(n) extra space.
    public int singleNumber(int[] nums) {
        Map<Integer, Integer> count = new HashMap<>();
        for (int x : nums) count.merge(x, 1, Integer::sum);
        for (Map.Entry<Integer, Integer> e : count.entrySet()) if (e.getValue() == 1) return e.getKey();
        throw new IllegalArgumentException("no value appears exactly once");
    }
}
