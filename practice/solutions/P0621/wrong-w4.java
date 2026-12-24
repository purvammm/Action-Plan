// Wrong version w4 of P0621: The formula counting only one most frequent letter (generated from the reference by tools/run-java.mjs)
class Solution {
    public int leastInterval(char[] tasks, int n) {
        int[] count = new int[26];
        int maxCount = 0;
        for (char t : tasks) maxCount = Math.max(maxCount, ++count[t - 'A']);
        return Math.max(tasks.length, (maxCount - 1) * (n + 1) + 1);   // + 1, not + K
    }
}
