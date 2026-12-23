// Wrong version w4 of P0062: The binomial formula in int (generated from the reference by tools/run-java.mjs)
class Solution {
    public int uniquePaths(int m, int n) {
        int result = 1;                                // C(n - 1 + i, i) after step i
        for (int i = 1; i <= m - 1; i++) {
            result = result * (n - 1 + i) / i;         // the product overflows before the division
        }
        return result;
    }
}
