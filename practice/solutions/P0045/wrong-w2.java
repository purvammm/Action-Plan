// Wrong version w2 of P0045: Landing on the biggest value in range (generated from the reference by tools/run-java.mjs)
class Solution {
    public int jump(int[] nums) {
        int jumps = 0, i = 0, n = nums.length;
        while (i < n - 1) {
            jumps++;
            if (i + nums[i] >= n - 1) break;              // the end is within one jump
            int next = i + 1;
            for (int j = i + 1; j <= i + nums[i]; j++)
                if (nums[j] > nums[next]) next = j;       // the landing with the strongest jump
            i = next;
        }
        return jumps;
    }
}
