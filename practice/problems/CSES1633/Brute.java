import java.io.*;
import java.math.BigInteger;

// The exact counts with BigInteger, and one remainder at the very end. A separate check on the
// modular arithmetic of the reference; fine for n up to a few thousand.
public class Brute {
    public static void main(String[] args) throws IOException {
        int n = Integer.parseInt(new BufferedReader(new InputStreamReader(System.in)).readLine().trim());
        BigInteger[] ways = new BigInteger[n + 1];
        ways[0] = BigInteger.ONE;
        for (int s = 1; s <= n; s++) {
            BigInteger total = BigInteger.ZERO;
            for (int f = 1; f <= 6 && f <= s; f++) total = total.add(ways[s - f]);
            ways[s] = total;
        }
        System.out.println(ways[n].mod(BigInteger.valueOf(1_000_000_007)));
    }
}
