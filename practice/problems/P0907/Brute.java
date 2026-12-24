class Brute {
    // Every subarray, extending a running minimum: O(n^2) time, O(1) extra space. The sum of one row
    // is at most 3 * 10^4 * 3 * 10^4 = 9 * 10^8, so a long never overflows before the modulo.
    public int sumSubarrayMins(int[] arr) {
        final long MOD = 1_000_000_007L;
        long sum = 0;
        for (int i = 0; i < arr.length; i++) {
            int min = Integer.MAX_VALUE;
            for (int j = i; j < arr.length; j++) {
                min = Math.min(min, arr[j]);
                sum += min;
            }
            sum %= MOD;
        }
        return (int) sum;
    }
}
