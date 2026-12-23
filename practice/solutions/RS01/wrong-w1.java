// Wrong version w1 of RS01: A counting array sized for small coach numbers (generated from the reference by tools/run-java.mjs)
class Solution {
    public int busiestCoach(int[] coaches) {
        int[] passengers = new int[100_001];          // assumes coach numbers stay small
        for (int c : coaches) passengers[c]++;
        int best = 0;
        for (int c = 1; c < passengers.length; c++)
            if (passengers[c] > passengers[best]) best = c;
        return best;
    }
}
