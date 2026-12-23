class Brute {
    // Try every speed from 1 upward and return the first that finishes in time: O(answer * n).
    public int minEatingSpeed(int[] piles, int h) {
        for (int k = 1; ; k++) {
            long hours = 0;
            for (int p : piles) hours += (p + (long) k - 1) / k;
            if (hours <= h) return k;
        }
    }
}
