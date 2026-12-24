public class RealSearch {
    // Integer square root: the largest r with r * r <= x, i.e. the first r with r * r > x, minus one.
    static int isqrt(int x) {
        long lo = 0, hi = (long) x + 1;                // r = x + 1 always has r * r > x
        while (lo < hi) {
            long mid = lo + (hi - lo) / 2;
            if (mid * mid > x) hi = mid;               // long: 46341 * 46341 does not fit in an int
            else lo = mid + 1;
        }
        return (int) (lo - 1);
    }

    static int isqrtIntOverflow(int x) {
        int lo = 0, hi = x;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (mid * mid > x) hi = mid;               // int multiplication wraps around
            else lo = mid + 1;
        }
        return lo - 1;
    }

    // Hours to run stretches of d[i] km at speed min(v, limit[i]): never increases as v grows.
    static double hours(double[] d, double[] limit, double v) {
        double h = 0;
        for (int i = 0; i < d.length; i++) h += d[i] / Math.min(v, limit[i]);
        return h;
    }

    public static void main(String[] args) {
        System.out.println("isqrt(8) = " + isqrt(8) + ", isqrt(2147395600) = " + isqrt(2147395600) + ", isqrt(2147483647) = " + isqrt(2147483647));
        System.out.println("int version: isqrt(2147483647) = " + isqrtIntOverflow(2147483647));

        // The slowest uniform speed that runs four stretches within 75 minutes.
        double[] d = {12.5, 30, 8, 45.5}, limit = {60, 100, 40, 110};
        double target = 1.25, lo = 1, hi = 110, eps = 1e-6;
        System.out.printf("hours at 110 km/h = %.4f, so the target 1.25 h is reachable%n", hours(d, limit, hi));
        int iterations = 0;
        while (hi - lo > eps) {                        // invariant: lo is too slow, hi is fast enough
            double mid = lo + (hi - lo) / 2;
            if (hours(d, limit, mid) <= target) hi = mid;
            else lo = mid;
            iterations++;
        }
        System.out.printf("tolerance 1e-6: %d iterations, ceil(log2(109 / 1e-6)) = %d, speed %.6f km/h%n",
                iterations, (int) Math.ceil(Math.log(109 / eps) / Math.log(2)), hi);
        double lo2 = 1, hi2 = 110;
        for (int i = 0; i < 100; i++) {
            double mid = lo2 + (hi2 - lo2) / 2;
            if (hours(d, limit, mid) <= target) hi2 = mid;
            else lo2 = mid;
        }
        System.out.printf("100 fixed iterations: speed %.6f km/h, hi - lo = %.3e%n", hi2, hi2 - lo2);

        // A tolerance finer than the gap between neighbouring doubles: the interval stops shrinking.
        double a = 0, b = 1e18;                        // search for sqrt(1e18) = 1e9
        int steps = 0;
        while (b - a > 1e-9 && steps < 10_000) {
            double mid = a + (b - a) / 2;
            if (mid * mid >= 1e18) b = mid;
            else a = mid;
            steps++;
        }
        System.out.println("tolerance 1e-9 near 1e9: stopped by the cap after " + steps + " steps, b - a = " + (b - a) + ", Math.ulp(1e9) = " + Math.ulp(1e9));
    }
}
