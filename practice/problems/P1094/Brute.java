class Brute {
    // For every kilometre, add up the passengers of the trips that cover it (from <= km < to):
    // O(1000 * trips), obviously correct.
    public boolean carPooling(int[][] trips, int capacity) {
        for (int km = 0; km <= 1000; km++) {
            int onBoard = 0;
            for (int[] t : trips) if (t[1] <= km && km < t[2]) onBoard += t[0];
            if (onBoard > capacity) return false;
        }
        return true;
    }
}
