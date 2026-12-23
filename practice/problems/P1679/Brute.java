import java.util.*;

class Brute {
    // Exhaustive search over the set of still-unused positions (a bitmask, memoised): the first
    // unused position is either left out or paired with any later unused partner. O(2^n * n).
    int[] nums; int k; int[] memo;

    public int maxOperations(int[] nums, int k) {
        if (nums.length > 20) throw new IllegalArgumentException("the brute force handles n <= 20");
        this.nums = nums; this.k = k;
        memo = new int[1 << nums.length];
        Arrays.fill(memo, -1);
        return best((1 << nums.length) - 1);
    }

    int best(int left) {
        if (left == 0) return 0;
        if (memo[left] >= 0) return memo[left];
        int i = Integer.numberOfTrailingZeros(left);
        int rest = left & ~(1 << i);
        int result = best(rest);                                  // position i stays unpaired
        for (int j = i + 1; j < nums.length; j++)
            if ((rest >> j & 1) == 1 && nums[i] + nums[j] == k)
                result = Math.max(result, 1 + best(rest & ~(1 << j)));
        return memo[left] = result;
    }
}
