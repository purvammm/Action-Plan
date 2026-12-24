class Brute {
    // Trial division: k is prime when no d with d * d <= k divides it. About n * sqrt(n) / ln n
    // steps, fine up to about 10^6 and plainly correct.
    public int countPrimes(int n) {
        int count = 0;
        for (int k = 2; k < n; k++) {
            boolean prime = true;
            for (int d = 2; (long) d * d <= k && prime; d++) if (k % d == 0) prime = false;
            if (prime) count++;
        }
        return count;
    }
}
