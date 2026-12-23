// Wrong version w4 of P1658: Trying every split of prefix and suffix (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minOperations(int[] nums, int x) {
        int n = nums.length, best = -1, prefix = 0;
        for (int a = 0; a <= n; a++) {                      // a elements from the left
            if (a > 0) prefix += nums[a - 1];
            if (prefix > x) break;
            int suffix = 0;
            for (int b = 0; a + b <= n; b++) {              // and b from the right
                if (b > 0) suffix += nums[n - b];
                if (prefix + suffix == x && (best == -1 || a + b < best)) best = a + b;
                if (prefix + suffix >= x) break;
            }
        }
        return best;
    }
}
