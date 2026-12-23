// Wrong version w3 of P0050: Ignoring the sign of the exponent (generated from the reference by tools/run-java.mjs)
class Solution {
    public double myPow(double x, int n) {
        long e = n;                                   // widen first: -n overflows when n = Integer.MIN_VALUE
        return power(x, e);
    }

    // power(x, e) returns x^e for e >= 0, with one recursive call on e / 2.
    private double power(double x, long e) {
        if (e == 0) return 1.0;
        double half = power(x, e / 2);                // solve half of the problem once ...
        return e % 2 == 0 ? half * half : half * half * x;   // ... and reuse it for the other half
    }
}
