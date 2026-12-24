// NumbersThatBite.java · integer and floating-point behaviour the java questions rely on, on JDK 21:
// overflow in sums, products and midpoints, the exact methods, modular arithmetic, negative
// division and remainder, Math.abs of MIN_VALUE, shifts, an INF that overflows inside a relaxation,
// and doubles that do not compare the way they look.
// Questions: java-overflow, java-midpoint, java-negative-modulo, java-shifts, java-abs-min-value,
// java-infinity, java-floating-point.
// Run: java --source 21 NumbersThatBite.java
import java.util.*;

public class NumbersThatBite {
    static final int MOD = 1_000_000_007;

    public static void main(String[] args) {
        // Sums and products.
        int[] fares = new int[100_000];
        Arrays.fill(fares, 1_000_000_000);
        int intSum = 0; long longSum = 0;
        for (int f : fares) { intSum += f; longSum += f; }
        System.out.println("10^5 values of 10^9: int sum " + intSum + ", long sum " + longSum);
        int a = 100_000, b = 100_000;
        System.out.println("a = b = 100000: a * b = " + (a * b) + ", (long) (a * b) = " + (long) (a * b) + ", (long) a * b = " + (long) a * b);
        try { Math.multiplyExact(a, b); } catch (ArithmeticException e) { System.out.println("Math.multiplyExact(100000, 100000): ArithmeticException: " + e.getMessage()); }
        try { Math.addExact(Integer.MAX_VALUE, 1); } catch (ArithmeticException e) { System.out.println("Math.addExact(MAX_VALUE, 1): ArithmeticException: " + e.getMessage()); }
        System.out.println("Math.toIntExact(3_000_000_000L) throws: " + throwsArithmetic(() -> Math.toIntExact(3_000_000_000L)));
        System.out.println("Integer.MIN_VALUE / -1 = " + (Integer.MIN_VALUE / -1) + " (no exception)");

        // Modular arithmetic with 10^9 + 7.
        long x = MOD - 1, y = MOD - 2;
        System.out.println("(MOD-1) * (MOD-2) as long = " + x * y + " (< Long.MAX_VALUE " + Long.MAX_VALUE + "), mod = " + (x * y) % MOD);
        int xi = MOD - 1, yi = MOD - 2;
        System.out.println("the same product in int: " + xi * yi + ", % MOD = " + (xi * yi) % MOD);
        long acc = 0; long wrongAcc = 0;
        for (int i = 0; i < 20; i++) { acc = (acc + x * y % MOD) % MOD; wrongAcc += x * y; }
        java.math.BigInteger exact = java.math.BigInteger.valueOf(x * y).multiply(java.math.BigInteger.valueOf(20));
        System.out.println("sum of 20 such products: reduced each step " + acc + "; unreduced, the true sum is " + exact + " but the long holds " + wrongAcc + " (wrapped, still positive: " + (wrongAcc > 0) + ")");
        long p = 5, q = 7;
        System.out.println("(5 - 7) % MOD = " + (p - q) % MOD + "; (5 - 7 + MOD) % MOD = " + (p - q + MOD) % MOD + "; Math.floorMod(5 - 7, MOD) = " + Math.floorMod(p - q, MOD));

        // Division and remainder round toward zero.
        System.out.println("-7 / 2 = " + (-7 / 2) + ", -7 % 2 = " + (-7 % 2) + ", Math.floorDiv(-7, 2) = " + Math.floorDiv(-7, 2) + ", Math.floorMod(-7, 2) = " + Math.floorMod(-7, 2)
            + ", 7 % -3 = " + (7 % -3) + ", Math.floorMod(7, -3) = " + Math.floorMod(7, -3));
        System.out.println("-1 % 26 = " + (-1 % 26) + "; ((-1 % 26) + 26) % 26 = " + ((-1 % 26) + 26) % 26 + "; 7 / 2 = " + (7 / 2) + ", ceiling (7 + 2 - 1) / 2 = " + ((7 + 2 - 1) / 2) + ", Math.ceilDiv(7, 2) = " + Math.ceilDiv(7, 2));

        // Math.abs(MIN_VALUE) and hash-based indexes.
        int h = "polygenelubricants".hashCode();
        System.out.println("Math.abs(Integer.MIN_VALUE) = " + Math.abs(Integer.MIN_VALUE) + "; -Integer.MIN_VALUE = " + (-Integer.MIN_VALUE)
            + "; \"polygenelubricants\".hashCode() = " + h + "; Math.abs(h) % 10 = " + Math.abs(h) % 10 + ", Math.floorMod(h, 10) = " + Math.floorMod(h, 10) + ", (h & 0x7fffffff) % 10 = " + (h & 0x7fffffff) % 10);
        System.out.println("Math.absExact(Integer.MIN_VALUE) throws: " + throwsArithmetic(() -> Math.absExact(Integer.MIN_VALUE)));

        // Shifts.
        System.out.println("1 << 31 = " + (1 << 31) + ", 1 << 32 = " + (1 << 32) + ", 1 << 33 = " + (1 << 33) + ", 1L << 32 = " + (1L << 32) + ", 1 << 40 stored in long = " + (long) (1 << 40) + ", 1L << 40 = " + (1L << 40));
        System.out.println("-8 >> 1 = " + (-8 >> 1) + ", -8 >>> 1 = " + (-8 >>> 1) + ", -1 >>> 28 = " + (-1 >>> 28));

        // Midpoints.
        int lo = 1_500_000_000, hi = 2_000_000_000;
        System.out.println("lo = 1.5e9, hi = 2e9: (lo + hi) / 2 = " + (lo + hi) / 2 + ", lo + (hi - lo) / 2 = " + (lo + (hi - lo) / 2) + ", (lo + hi) >>> 1 = " + ((lo + hi) >>> 1));
        int nlo = -10, nhi = -3;
        System.out.println("lo = -10, hi = -3: lo + (hi - lo) / 2 = " + (nlo + (nhi - nlo) / 2) + ", (lo + hi) >>> 1 = " + ((nlo + nhi) >>> 1) + ", (lo + hi) >> 1 = " + ((nlo + nhi) >> 1));

        // INF = Integer.MAX_VALUE inside a relaxation.
        int INF = Integer.MAX_VALUE;
        int[] dist = {0, INF, INF};
        int[][] edges = {{1, 2, 5}, {0, 1, 4}};            // u, v, w: the edge out of an unreached vertex is relaxed first
        int[] bad = dist.clone(), good = dist.clone();
        for (int[] e : edges) if (bad[e[0]] + e[2] < bad[e[1]]) bad[e[1]] = bad[e[0]] + e[2];
        for (int[] e : edges) if (good[e[0]] != INF && good[e[0]] + e[2] < good[e[1]]) good[e[1]] = good[e[0]] + e[2];
        System.out.println("relaxing 1 -> 2 (w 5) before vertex 1 is reached: INF + 5 = " + (INF + 5) + "; dist with the overflow " + Arrays.toString(bad) + ", with the INF check " + Arrays.toString(good));

        // Doubles.
        double s = 0;
        for (int i = 0; i < 10; i++) s += 0.1;
        System.out.println("0.1 + 0.2 == 0.3: " + (0.1 + 0.2 == 0.3) + " (" + (0.1 + 0.2) + "); ten 0.1s sum to " + s + "; Math.abs(s - 1.0) < 1e-9: " + (Math.abs(s - 1.0) < 1e-9));
        System.out.println("0.0 == -0.0: " + (0.0 == -0.0) + ", Double.compare(0.0, -0.0) = " + Double.compare(0.0, -0.0) + ", Double.valueOf(0.0).equals(-0.0): " + Double.valueOf(0.0).equals(-0.0)
            + "; NaN == NaN: " + (Double.NaN == Double.NaN) + ", Double.compare(NaN, NaN) = " + Double.compare(Double.NaN, Double.NaN));
        long big = 999_999_999_999_999_999L;
        long root = (long) Math.sqrt(big);
        System.out.println("n = 10^18 - 1: (long) Math.sqrt(n) = " + root + ", root * root <= n: " + (root * root <= big) + "; corrected root " + isqrt(big));
        System.out.println("(int) 2.9 = " + (int) 2.9 + ", (int) -2.9 = " + (int) -2.9 + ", Math.round(-2.5) = " + Math.round(-2.5) + ", Math.round(2.5) = " + Math.round(2.5) + ", (int) 1e10 = " + (int) 1e10);
    }
    static long isqrt(long n) { long r = (long) Math.sqrt(n); while (r * r > n) r--; while ((r + 1) * (r + 1) <= n) r++; return r; }
    static boolean throwsArithmetic(Runnable r) { try { r.run(); return false; } catch (ArithmeticException e) { return true; } }
}
