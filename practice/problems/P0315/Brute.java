import java.util.*;

class Brute {
    // For each index, count the smaller values to its right: O(n^2) time, O(1) extra space.
    public List<Integer> countSmaller(int[] nums) {
        List<Integer> out = new ArrayList<>();
        for (int i = 0; i < nums.length; i++) {
            int count = 0;
            for (int j = i + 1; j < nums.length; j++) if (nums[j] < nums[i]) count++;
            out.add(count);
        }
        return out;
    }
}
