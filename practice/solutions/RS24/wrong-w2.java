// Wrong version w2 of RS24: Hopping to the cheapest station in reach (generated from the reference by tools/run-java.mjs)
class Solution {
    public long cheapestHops(int[] fees, int k) {
        int n = fees.length, at = 0;
        long total = fees[0];
        while (at < n - 1) {
            if (at + k >= n - 1) { total += fees[n - 1]; break; }   // the end is in reach: go there
            int next = at + 1;
            for (int j = at + 2; j <= at + k; j++) if (fees[j] < fees[next]) next = j;   // the cheapest halt in reach
            total += fees[next];
            at = next;
        }
        return total;
    }
}
