// Lesson 2.1 · where int arithmetic overflows, and the three ways to stay safe: a long,
// a check before the operation, and Math.*Exact in tests.
public class Overflow {
    public static void main(String[] args) {
        System.out.println("int:  " + Integer.MIN_VALUE + " .. " + Integer.MAX_VALUE);
        System.out.println("long: " + Long.MIN_VALUE + " .. " + Long.MAX_VALUE);

        // 1. Sums. Three Rail Saathi zones each took 1 000 000 000 paise (Rs 1 crore) today.
        int[] zonePaise = {1_000_000_000, 1_000_000_000, 1_000_000_000};
        int intTotal = 0;
        long longTotal = 0;
        for (int p : zonePaise) {
            intTotal += p;                  // wraps around silently
            longTotal += p;                 // p is widened to long before the addition
        }
        System.out.println("sum as int:  " + intTotal);
        System.out.println("sum as long: " + longTotal);

        // 2. Products. 100 000 seats on 100 000 km of routes.
        int seats = 100_000, km = 100_000;
        int asInt = seats * km;
        long tooLate = seats * km;          // multiplied as int, widened afterwards
        long inTime = (long) seats * km;    // one operand is long, so the multiplication is too
        System.out.println("product: int " + asInt + ", long after the fact " + tooLate + ", long first " + inTime);

        // 3. The midpoint of a large range.
        int lo = 1_500_000_000, hi = 2_000_000_000;
        System.out.println("(lo + hi) / 2      = " + (lo + hi) / 2);
        System.out.println("lo + (hi - lo) / 2 = " + (lo + (hi - lo) / 2));

        // 4. Check before you add: for non-negative values, a + b overflows exactly when a > MAX - b.
        int a = 2_000_000_000, b = 500_000_000;
        System.out.println("a > MAX - b: " + (a > Integer.MAX_VALUE - b));
        try {
            System.out.println(Math.addExact(a, b));
        } catch (ArithmeticException e) {
            System.out.println("Math.addExact(a, b) threw ArithmeticException: " + e.getMessage());
        }

        // 5. Integer.MAX_VALUE as "infinity", and other edges of the range.
        int inf = Integer.MAX_VALUE;
        System.out.println("inf + 1 = " + (inf + 1) + ", and inf + 5 < inf is " + (inf + 5 < inf));
        System.out.println("Math.abs(Integer.MIN_VALUE) = " + Math.abs(Integer.MIN_VALUE));
        int x = Integer.MAX_VALUE;
        x += 1L;                            // a compound assignment casts back to int without a word
        System.out.println("x += 1L gives " + x);
        System.out.println("an int of milliseconds lasts " + Integer.MAX_VALUE / 86_400_000.0 + " days");
    }
}
