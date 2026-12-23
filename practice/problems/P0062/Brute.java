import java.math.BigInteger;

class Brute {
    // An independent oracle: every path is a sequence of m - 1 down moves and n - 1 right moves,
    // so the count is the number of ways to choose which moves go down, C(m + n - 2, m - 1).
    // BigInteger keeps every step exact; after step i the value is C(n - 1 + i, i).
    public int uniquePaths(int m, int n) {
        BigInteger c = BigInteger.ONE;
        for (int i = 1; i <= m - 1; i++) {
            c = c.multiply(BigInteger.valueOf(n - 1 + i)).divide(BigInteger.valueOf(i));
        }
        return c.intValueExact();
    }
}
