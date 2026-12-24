// Wrong version w4 of CSES1633: Forgetting that a small total cannot use every face (generated from the reference by tools/run-java.mjs)
import java.io.*;

public class Main {
    static final int MOD = 1_000_000_007;

    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        int[] ways = new int[n + 1];           // ways[s]: ordered sequences of throws with sum s, mod 10^9 + 7
        ways[0] = 1;                           // the empty sequence
        // Invariant: when sum s is reached, ways[t] is the count for every t < s, mod 10^9 + 7.
        for (int s = 1; s <= n; s++) {
            long total = 0;                    // six values below 10^9 + 7 overflow an int
            for (int face = 1; face <= 6; face++) total += ways[s - face];
            ways[s] = (int) (total % MOD);
        }
        System.out.println(ways[n]);
    }
}
