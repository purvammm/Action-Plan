// Wrong version w1 of P0050: Solving the same half twice (generated from the reference by tools/run-java.mjs)
class Solution {
    public double myPow(double x, int n) {
        long e = n;                                   // widen first: -n overflows when n = Integer.MIN_VALUE
        if (e < 0) {                                  // x^-e = (1/x)^e
            x = 1 / x;
            e = -e;
        }
        return power(x, e);
    }

    // power(x, e) returns x^e for e >= 0, with one recursive call on e / 2.
    private double power(double x, long e) {
        if (e == 0) return 1.0;
        if (e % 2 == 0) return power(x, e / 2) * power(x, e / 2);   // the same half, solved twice
        return power(x, e / 2) * power(x, e / 2) * x;
    }
}
