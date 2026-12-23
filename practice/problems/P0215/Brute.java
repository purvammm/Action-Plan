import java.util.*;

class Brute {
    // Sort a copy and read the answer from its position: O(n log n).
    public int findKthLargest(int[] nums, int k) {
        int[] sorted = nums.clone();
        Arrays.sort(sorted);
        return sorted[sorted.length - k];
    }
}
