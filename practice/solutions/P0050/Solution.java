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
        if (e == 0) Trace.row("call", "power(" + x + ", 0)", "half", "-", "e is", "zero", "returns", 1.0); // @trace
        if (e == 0) return 1.0;
        double half = power(x, e / 2);                // solve half of the problem once ...
        Trace.row("call", "power(" + x + ", " + e + ")", "half", half, "e is", e % 2 == 0 ? "even: half * half" : "odd: half * half * x", "returns", e % 2 == 0 ? half * half : half * half * x); // @trace
        return e % 2 == 0 ? half * half : half * half * x;   // ... and reuse it for the other half
    }
}
