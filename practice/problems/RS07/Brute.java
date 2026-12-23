class Brute {
    // Look at every departure: the smallest one at or after t, otherwise the smallest overall. O(n).
    public int nextDeparture(int[] departures, int t) {
        int best = -1, earliest = 0;
        for (int i = 0; i < departures.length; i++) {
            if (departures[i] < departures[earliest]) earliest = i;
            if (departures[i] >= t && (best == -1 || departures[i] < departures[best])) best = i;
        }
        return best == -1 ? earliest : best;
    }
}
