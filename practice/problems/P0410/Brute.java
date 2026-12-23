class Brute {
    // Try every set of exactly k - 1 cut positions (among 2^(n-1) candidates) and keep the best
    // largest piece sum. It uses neither the greedy check nor the "at most k" relaxation.
    public int splitArray(int[] nums, int k) {
        int n = nums.length, best = Integer.MAX_VALUE;
        for (int cuts = 0; cuts < (1 << (n - 1)); cuts++) {
            if (Integer.bitCount(cuts) != k - 1) continue;        // exactly k non-empty pieces
            int largest = 0, sum = 0;
            for (int i = 0; i < n; i++) {
                sum += nums[i];
                if (i == n - 1 || (cuts >> i & 1) == 1) {         // a cut after index i ends a piece
                    largest = Math.max(largest, sum);
                    sum = 0;
                }
            }
            best = Math.min(best, largest);
        }
        return best;
    }
}
