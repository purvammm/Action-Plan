import java.math.BigInteger;

// Exact products of numbers too long for a long, digit by digit, checked against BigInteger.
public class MultiplyStrings {
    public static void main(String[] args) {
        long big = 3_037_000_500L;
        System.out.println("long: " + big + " * " + big + " = " + big * big + " (wrapped around)");
        try {
            Math.multiplyExact(big, big);
        } catch (ArithmeticException e) {
            System.out.println("Math.multiplyExact: ArithmeticException: " + e.getMessage());
        }
        String[][] pairs = {{"3037000500", "3037000500"}, {"98765432109876543210", "12345678901234567890"},
                            {"0", "450"}, {"9", "9"}, {"100", "100"}};
        for (String[] p : pairs) {
            String mine = multiply(p[0], p[1]);
            String exact = new BigInteger(p[0]).multiply(new BigInteger(p[1])).toString();
            System.out.println(p[0] + " x " + p[1] + " = " + mine + (mine.equals(exact) ? "  (matches BigInteger)" : "  MISMATCH"));
        }
    }

    // Schoolbook multiplication. a[i] * b[j] lands in place i + j + 1 of a buffer of m + n digits;
    // its carry moves one place left. The product of an m-digit and an n-digit number has at most
    // m + n digits, so the buffer never overflows and digits[0] ends at most 9.
    static String multiply(String a, String b) {
        int m = a.length(), n = b.length();
        int[] digits = new int[m + n];
        for (int i = m - 1; i >= 0; i--) {
            for (int j = n - 1; j >= 0; j--) {
                int sum = (a.charAt(i) - '0') * (b.charAt(j) - '0') + digits[i + j + 1];
                digits[i + j + 1] = sum % 10;
                digits[i + j] += sum / 10;
            }
        }
        StringBuilder sb = new StringBuilder();
        for (int d : digits) {
            if (sb.length() == 0 && d == 0) continue;     // skip leading zeros
            sb.append(d);
        }
        return sb.length() == 0 ? "0" : sb.toString();
    }
}
