// Wrong version w2 of RS11: Counting every train that meets one train (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minPlatforms(int[] arrival, int[] departure) {
        int n = arrival.length, best = 0;
        for (int i = 0; i < n; i++) {
            int overlapping = 1;                                  // train i itself
            for (int j = 0; j < n; j++)
                if (j != i && arrival[j] < departure[i] && arrival[i] < departure[j]) overlapping++;
            best = Math.max(best, overlapping);                   // trains that meet train i at some point
        }
        return best;
    }
}
