class Brute {
    // best[i] = the fewest refills that end with a refill at station i, from every earlier station
    // that can reach it. O(n^2), and no choice is made greedily.
    public int fewestStops(int distance, int range, int[] stations) {
        if (range >= distance) return 0;
        int n = stations.length, answer = -1;
        int[] best = new int[n];
        for (int i = 0; i < n; i++) {
            best[i] = stations[i] <= range ? 1 : Integer.MAX_VALUE;
            for (int j = 0; j < i; j++)
                if (best[j] != Integer.MAX_VALUE && stations[i] - stations[j] <= range)
                    best[i] = Math.min(best[i], best[j] + 1);
            if (best[i] != Integer.MAX_VALUE && distance - stations[i] <= range && (answer == -1 || best[i] < answer))
                answer = best[i];
        }
        return answer;
    }
}
