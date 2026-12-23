// Wrong version w4 of RS07: Treating the timetable as sorted (generated from the reference by tools/run-java.mjs)
class Solution {
    public int nextDeparture(int[] departures, int t) {
        int lo = 0, hi = departures.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (departures[mid] < t) lo = mid + 1;
            else hi = mid;
        }
        return lo == departures.length ? 0 : lo;   // assumes index 0 is the earliest
    }
}
