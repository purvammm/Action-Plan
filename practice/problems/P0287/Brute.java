class Brute {
    // Marks each value in a table. O(n) time but O(n) extra space, which the task forbids;
    // as an oracle it only has to be obviously correct.
    public int findDuplicate(int[] nums) {
        boolean[] seen = new boolean[nums.length];
        for (int x : nums) {
            if (seen[x]) return x;
            seen[x] = true;
        }
        return -1;
    }
}
