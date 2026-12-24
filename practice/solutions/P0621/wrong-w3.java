// Wrong version w3 of P0621: The formula without max(N, …) (generated from the reference by tools/run-java.mjs)
class Solution {
    public int leastInterval(char[] tasks, int n) {
        int[] count = new int[26];
        int maxCount = 0;
        for (char t : tasks) maxCount = Math.max(maxCount, ++count[t - 'A']);
        int withMax = 0;
        for (int c : count) if (c == maxCount) withMax++;
        return (maxCount - 1) * (n + 1) + withMax;      // assumes the frame always has idle room
    }
}
