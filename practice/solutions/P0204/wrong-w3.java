// Wrong version w3 of P0204: An outer loop that runs to n (generated from the reference by tools/run-java.mjs)
class Solution {
    public int countPrimes(int n) {
        boolean[] composite = new boolean[n];                 // composite[k] for 0 <= k < n
        // Invariant: when the loop reaches i, every composite k < n whose smallest prime factor is
        // below i is marked, so an unmarked i is prime.
        for (int i = 2; i < n; i++) {                         // every i below n
            if (composite[i]) continue;
            for (int j = i * i; j < n; j += i) composite[j] = true;   // smaller multiples are done
        }
        int count = 0;
        for (int k = 2; k < n; k++) if (!composite[k]) count++;
        return count;
    }
}
