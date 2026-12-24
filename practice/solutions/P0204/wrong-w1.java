// Wrong version w1 of P0204: Trial division of every number (generated from the reference by tools/run-java.mjs)
class Solution {
    public int countPrimes(int n) {
        int count = 0;
        for (int k = 2; k < n; k++) if (isPrime(k)) count++;
        return count;
    }

    private boolean isPrime(int k) {                     // trial division up to the square root
        for (int d = 2; d * d <= k; d++) if (k % d == 0) return false;
        return true;
    }
}
