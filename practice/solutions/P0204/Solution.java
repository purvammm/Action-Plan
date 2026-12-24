class Solution {
    public int countPrimes(int n) {
        boolean[] composite = new boolean[n];                 // composite[k] for 0 <= k < n
        // Invariant: when the loop reaches i, every composite k < n whose smallest prime factor is
        // below i is marked, so an unmarked i is prime.
        for (int i = 2; i * i < n; i++) {                     // i * i < n <= 5 * 10^6 fits in an int
            if (composite[i]) continue;
            for (int j = i * i; j < n; j += i) composite[j] = true;   // smaller multiples are done
            Trace.row("i", i, "marked from", i * i, "in steps of", i, "unmarked from 2", unmarked(composite)); // @trace
        }
        int count = 0;
        for (int k = 2; k < n; k++) if (!composite[k]) count++;
        Trace.row("i", "done", "unmarked from 2", unmarked(composite), "count", count); // @trace
        return count;
    }
    private static java.util.List<Integer> unmarked(boolean[] c) { java.util.List<Integer> out = new java.util.ArrayList<>(); for (int k = 2; k < c.length; k++) if (!c[k]) out.add(k); return out; } // @trace
}
