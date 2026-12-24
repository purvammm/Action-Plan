// Lesson 3.2 · From a constraint line to a target complexity. For each Rail Saathi constraint it
// counts the operations of every complexity class and reports the most expensive class that stays
// within a budget of 10^8 simple operations (about one second in Java: a rule of thumb, not a
// law), then the next class up. log n is the number of halvings that bring n down to 1, as in the
// complexity calculator. The second part reads value ranges: when a sum needs a long, and why a
// product must be taken in long before the modulo.
// Run: java --source 21 TargetComplexity.java
public class TargetComplexity {
    static final double BUDGET = 1e8;
    static final String[] CLASSES = {"O(log n)", "O(sqrt n)", "O(n)", "O(n log n)", "O(n^2)", "O(n^3)", "O(2^n)", "O(n!)"};

    static double halvings(double n) {
        int h = 0;
        for (double m = n; m > 1; m /= 2) h++;
        return h;
    }

    static double ops(String c, double n) {
        return switch (c) {
            case "O(log n)" -> halvings(n);
            case "O(sqrt n)" -> Math.sqrt(n);
            case "O(n)" -> n;
            case "O(n log n)" -> n * halvings(n);
            case "O(n^2)" -> n * n;
            case "O(n^3)" -> n * n * n;
            case "O(2^n)" -> Math.pow(2, n);
            default -> {
                double f = 1;
                for (int k = 2; k <= n && f < Double.POSITIVE_INFINITY; k++) f *= k;
                yield f;
            }
        };
    }

    // 3628800 below 10^7, else 1.3e8; Infinity by name.
    static String num(double x) {
        if (Double.isInfinite(x)) return "Infinity";
        if (x < 1e7) return String.valueOf((long) Math.round(x));
        int e = (int) Math.floor(Math.log10(x));
        double m = Math.round(x / Math.pow(10, e) * 10) / 10.0;
        if (m >= 10) { m = 1; e++; }
        return (m == Math.floor(m) ? String.valueOf((int) m) : String.valueOf(m)) + "e" + e;
    }

    record Constraint(String text, double n) {}

    public static void main(String[] args) {
        Constraint[] lines = {
            new Constraint("n <= 10 stations, visit all in the best order", 10),
            new Constraint("n <= 20 discount coupons, choose a subset", 20),
            new Constraint("n <= 500 stations, times between all pairs", 500),
            new Constraint("n <= 5000 trains, compare every pair", 5000),
            new Constraint("n <= 2*10^5 bookings", 200_000),
            new Constraint("n <= 10^6 ticket scans", 1_000_000),
            new Constraint("n <= 10^9, a value to search", 1e9),
            new Constraint("n <= 10^18, a value to search", 1e18)
        };
        System.out.println("budget: 10^8 simple operations, about one second");
        for (Constraint line : lines) {
            int best = -1;
            for (int i = 0; i < CLASSES.length; i++) if (ops(CLASSES[i], line.n()) <= BUDGET) best = i;
            String fits = best < 0 ? "nothing fits" : CLASSES[best] + " = " + num(ops(CLASSES[best], line.n()));
            String next = "";
            if (best + 1 < CLASSES.length) {
                double over = ops(CLASSES[best + 1], line.n());
                next = "; next " + CLASSES[best + 1] + " = " + num(over)
                     + (over < 10 * BUDGET ? String.format(java.util.Locale.ROOT, " (%.2f x the budget)", over / BUDGET) : "");
            }
            System.out.printf(java.util.Locale.ROOT, "%-48s %s%s%n", line.text(), fits, next);
        }

        System.out.println();
        System.out.println("value ranges: 2*10^5 amounts, each up to 10^9");
        int n = 200_000, amount = 1_000_000_000;
        int intSum = 0;
        long longSum = 0;
        for (int i = 0; i < n; i++) { intSum += amount; longSum += amount; }
        System.out.println("  sum in an int:  " + intSum);
        System.out.println("  sum in a long:  " + longSum);
        System.out.println("  Integer.MAX_VALUE = " + Integer.MAX_VALUE + ", Long.MAX_VALUE = " + Long.MAX_VALUE);

        final int MOD = 1_000_000_007;
        int a = 999_999_999, b = 999_999_999;
        System.out.println("answer modulo 10^9 + 7, a = b = 999999999:");
        System.out.println("  (a * b) % MOD        = " + (a * b) % MOD + "   (the int product overflowed first)");
        System.out.println("  (long) a * b % MOD   = " + (long) a * b % MOD);
    }
}
