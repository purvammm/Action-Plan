// Wrong version w3 of P1679: Searching for a partner with nested loops (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxOperations(int[] nums, int k) {
        boolean[] used = new boolean[nums.length];
        int ops = 0;
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) continue;
            for (int j = i + 1; j < nums.length; j++) {
                if (!used[j] && nums[i] + nums[j] == k) {
                    used[i] = used[j] = true;
                    ops++;
                    break;
                }
            }
        }
        return ops;
    }
}
