// Wrong version w3 of RS01: Recounting each coach for every booking (generated from the reference by tools/run-java.mjs)
class Solution {
    public int busiestCoach(int[] coaches) {
        int best = 0, bestCount = 0;
        for (int c : coaches) {
            int count = 0;
            for (int d : coaches) if (d == c) count++;      // rescans every booking
            if (count > bestCount || (count == bestCount && c < best)) { best = c; bestCount = count; }
        }
        return best;
    }
}
