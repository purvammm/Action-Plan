// Wrong version w4 of P0875: Starting the search at speed 0 (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minEatingSpeed(int[] piles, int h) {
        int lo = 0, hi = 0;
        for (int p : piles) hi = Math.max(hi, p);      // speed max(piles) needs n <= h hours: always fast enough
        // Invariant: every speed below lo is too slow, and speed hi is fast enough.
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (hoursAt(piles, mid) <= h) hi = mid;    // mid works, so the answer is at most mid
            else lo = mid + 1;                         // mid is too slow, and so is every smaller speed
        }
        return lo;
    }

    // Hours needed at speed k: a pile of p bananas takes ceil(p / k) hours.
    private long hoursAt(int[] piles, int k) {
        long hours = 0;                                // 10^4 piles of up to 10^9 hours each: use a long
        for (int p : piles) hours += (p + k - 1) / k;  // p + k - 1 <= 2 * 10^9 - 1 still fits in an int
        return hours;
    }
}
