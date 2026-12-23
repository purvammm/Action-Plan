// Wrong version w3 of P1011: Trying every capacity in turn (generated from the reference by tools/run-java.mjs)
class Solution {
    public int shipWithinDays(int[] weights, int days) {
        int capacity = 0;
        for (int w : weights) capacity = Math.max(capacity, w);
        while (true) {                                 // try every capacity from the heaviest package up
            int needed = 1, load = 0;
            for (int w : weights) {
                if (load + w > capacity) {
                    needed++;
                    load = 0;
                }
                load += w;
            }
            if (needed <= days) return capacity;
            capacity++;
        }
    }
}
