// Wrong version w3 of CSES1633: Recursion without memory (generated from the reference by tools/run-java.mjs)
import java.io.*;

public class Main {
    static final int MOD = 1_000_000_007;

    static long count(int s) {                                     // recomputes the same totals again and again
        if (s == 0) return 1;
        long total = 0;
        for (int face = 1; face <= 6 && face <= s; face++) total += count(s - face);
        return total % MOD;
    }

    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        System.out.println(count(n));
    }
}
