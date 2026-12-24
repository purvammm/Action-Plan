public class UlpStall {
    public static void main(String[] args) {
        // Search for sqrt(1e18) = 1e9 with a fixed number of halvings instead of while (hi - lo > 1e-9).
        double lo = 0, hi = 1e18;
        for (int step = 0; step < 100; step++) {
            double mid = lo + (hi - lo) / 2;
            if (mid * mid >= 1e18) hi = mid;
            else lo = mid;
        }
        System.out.println("100 halvings: hi = " + hi + ", hi - lo = " + (hi - lo));
        // The gap between neighbouring doubles grows with their size.
        for (double x : new double[]{89.7, 4096, 8192, 1e9, 1e12}) System.out.println("Math.ulp(" + x + ") = " + Math.ulp(x));
    }
}
