// Wrong version w4 of RS11: Counting the station at every arrival (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minPlatforms(int[] arrival, int[] departure) {
        int best = 0;
        for (int i = 0; i < arrival.length; i++) {
            int present = 0;
            for (int j = 0; j < arrival.length; j++)              // O(n) per arrival
                if (arrival[j] <= arrival[i] && arrival[i] < departure[j]) present++;
            best = Math.max(best, present);
        }
        return best;
    }
}
