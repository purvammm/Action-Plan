// Wrong version w4 of P0050: Multiplying |n| times (generated from the reference by tools/run-java.mjs)
class Solution {
    public double myPow(double x, int n) {
        long e = Math.abs((long) n);
        double result = 1.0;
        for (long i = 0; i < e; i++) result *= x;     // one multiplication per unit of the exponent
        return n < 0 ? 1 / result : result;
    }
}
