// Wrong version w2 of P0204: Counting up to n inclusive (generated from the reference by tools/run-java.mjs)
class Solution {
    public int countPrimes(int n) {
        boolean[] composite = new boolean[n + 1];             // room for n itself
        for (int i = 2; i * i <= n; i++) {
            if (composite[i]) continue;
            for (int j = i * i; j <= n; j += i) composite[j] = true;
        }
        int count = 0;
        for (int k = 2; k <= n; k++) if (!composite[k]) count++;   // counts n when n is prime
        return count;
    }
}
