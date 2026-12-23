// Wrong version w2 of P0875: Trying every speed from 1 upward (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minEatingSpeed(int[] piles, int h) {
        for (int k = 1; ; k++) {                       // try every speed in turn
            long hours = 0;
            for (int p : piles) hours += (p + k - 1) / k;
            if (hours <= h) return k;
        }
    }
}
