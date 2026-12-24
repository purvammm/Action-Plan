// Wrong version w4 of P0204: Marking 0 and 1 without checking n (generated from the reference by tools/run-java.mjs)
class Solution {
    public int countPrimes(int n) {
        boolean[] composite = new boolean[n];
        composite[0] = composite[1] = true;                   // 0 and 1 are not prime
        // Invariant: when the loop reaches i, every composite k < n whose smallest prime factor is
        // below i is marked, so an unmarked i is prime.
        for (int i = 2; i * i < n; i++) {                     // i * i < n <= 5 * 10^6 fits in an int
            if (composite[i]) continue;
            for (int j = i * i; j < n; j += i) composite[j] = true;   // smaller multiples are done
        }
        int count = 0;
        for (int k = 2; k < n; k++) if (!composite[k]) count++;
        return count;
    }
}
