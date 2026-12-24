class Brute {
    // Marks every index reachable from index 0, one jump length at a time: O(n * max jump).
    public boolean canJump(int[] nums) {
        boolean[] reach = new boolean[nums.length];
        reach[0] = true;
        for (int i = 0; i < nums.length; i++) {
            if (!reach[i]) continue;
            for (int step = 1; step <= nums[i] && i + step < nums.length; step++) reach[i + step] = true;
        }
        return reach[nums.length - 1];
    }
}
