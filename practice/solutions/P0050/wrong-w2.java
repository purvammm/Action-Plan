// Wrong version w2 of P0050: Negating the int exponent (generated from the reference by tools/run-java.mjs)
class Solution {
    public double myPow(double x, int n) {
        if (n == 0) return 1.0;
        if (n < 0) return 1 / myPow(x, -n);           // -n is still negative when n = Integer.MIN_VALUE
        double half = myPow(x, n / 2);
        return n % 2 == 0 ? half * half : half * half * x;
    }
}
