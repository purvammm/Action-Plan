public class Divide {
    // Long division in binary. Work in long so that |Integer.MIN_VALUE| fits, and subtract the
    // largest shifted divisor first. Invariant: quotient * b + a == |dividend| at every step.
    static int divide(int dividend, int divisor) {
        if (dividend == Integer.MIN_VALUE && divisor == -1) return Integer.MAX_VALUE;   // 2^31 does not fit
        long a = Math.abs((long) dividend), b = Math.abs((long) divisor);
        long quotient = 0;
        for (int shift = 31; shift >= 0; shift--) {
            if ((a >> shift) >= b) {                 // b * 2^shift still fits into what is left
                a -= b << shift;
                quotient += 1L << shift;
            }
        }
        boolean negative = (dividend < 0) != (divisor < 0);
        return (int) (negative ? -quotient : quotient);
    }

    public static void main(String[] args) {
        int[][] cases = {{2450, 35}, {7, -3}, {-7, 3}, {1, 1}, {Integer.MAX_VALUE, 2}, {Integer.MIN_VALUE, 1}, {Integer.MIN_VALUE, -1}};
        for (int[] c : cases) {
            System.out.printf("%11d / %2d: shifts %11d, Java's / %11d%n", c[0], c[1], divide(c[0], c[1]), c[0] / c[1]);
        }
        System.out.println("Math.abs(Integer.MIN_VALUE) = " + Math.abs(Integer.MIN_VALUE));
    }
}
