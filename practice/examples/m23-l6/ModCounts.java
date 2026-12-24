// Counting modulo 10^9 + 7: where overflow and negative remainders hide.
public class ModCounts {
    static final int MOD = 1_000_000_007;

    public static void main(String[] args) {
        int a = 999_999_999, b = 999_999_999;                    // two counts, already reduced
        System.out.println("int product:  " + (a * b) % MOD);
        System.out.println("long product: " + ((long) a * b) % MOD);
        int c = 1_000_000_006;                                   // two reduced values fit in an int, three do not
        System.out.println("int sum of two:   " + (c + c) % MOD + ", long: " + ((long) c + c) % MOD);
        System.out.println("int sum of three: " + (c + c + c) % MOD + ", long: " + ((long) c + c + c) % MOD);
        long hi = 3, lo = 10;                                    // f(hi) and f(lo - 1), both already reduced
        System.out.println("(hi - lo) % MOD = " + (hi - lo) % MOD + ", Math.floorMod = " + Math.floorMod(hi - lo, MOD));
        try {
            System.out.println(Math.multiplyExact(a, b));
        } catch (ArithmeticException e) {
            System.out.println("Math.multiplyExact: " + e.getMessage());
        }
    }
}
