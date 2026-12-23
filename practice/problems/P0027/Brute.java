import java.util.*;

class Brute {
    // Copy the survivors out, then write them back: O(n) time and O(n) extra space.
    public int removeElement(int[] nums, int val) {
        List<Integer> kept = new ArrayList<>();
        for (int x : nums) if (x != val) kept.add(x);
        for (int i = 0; i < kept.size(); i++) nums[i] = kept.get(i);
        return kept.size();
    }
}
