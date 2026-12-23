// Wrong version w3 of P0410: Trying every first cut recursively (generated from the reference by tools/run-java.mjs)
class Solution {
    public int splitArray(int[] nums, int k) {
        return best(nums, 0, k);
    }

    // The smallest largest sum for nums[from..n) cut into exactly k pieces.
    private int best(int[] nums, int from, int k) {
        int n = nums.length;
        if (k == 1) {
            int sum = 0;
            for (int i = from; i < n; i++) sum += nums[i];
            return sum;
        }
        int result = Integer.MAX_VALUE, first = 0;
        for (int end = from; end <= n - k; end++) {    // the first piece is nums[from..end]
            first += nums[end];
            result = Math.min(result, Math.max(first, best(nums, end + 1, k - 1)));
        }
        return result;
    }
}
