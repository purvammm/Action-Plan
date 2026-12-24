// Wrong version w3 of RS22: A DP over every earlier station (generated from the reference by tools/run-java.mjs)
class Solution {
    public int fewestStops(int distance, int range, int[] stations) {
        if (range >= distance) return 0;
        int n = stations.length, answer = -1;
        int[] best = new int[n];                          // best[i]: fewest refills ending with one at station i
        for (int i = 0; i < n; i++) {
            best[i] = stations[i] <= range ? 1 : Integer.MAX_VALUE;
            for (int j = i - 1; j >= 0 && stations[i] - stations[j] <= range; j--)   // every earlier station in range
                if (best[j] != Integer.MAX_VALUE) best[i] = Math.min(best[i], best[j] + 1);
            if (best[i] != Integer.MAX_VALUE && distance - stations[i] <= range && (answer == -1 || best[i] < answer))
                answer = best[i];
        }
        return answer;
    }
}
