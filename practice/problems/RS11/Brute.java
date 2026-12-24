class Brute {
    // The count of trains in the station only rises when a train arrives, so the busiest moment is
    // some arrival minute: count the trains present at each one. O(n^2).
    public int minPlatforms(int[] arrival, int[] departure) {
        int best = 0;
        for (int i = 0; i < arrival.length; i++) {
            int present = 0;
            for (int j = 0; j < arrival.length; j++)
                if (arrival[j] <= arrival[i] && arrival[i] < departure[j]) present++;   // train j is in at that minute
            best = Math.max(best, present);
        }
        return best;
    }
}
