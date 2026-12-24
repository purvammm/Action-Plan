// Wrong version w2 of ATDPC: Updating the three totals in place (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt();
        // a, b, c: the most happiness over the days so far when the last of them is spent on activity
        // A, B or C. Before the first day all three are 0.
        int a = 0, b = 0, c = 0;
        // Invariant: after day i, a, b and c hold the best totals for days 0..i ending with that activity.
        for (int i = 0; i < n; i++) {
            int x = nextInt(), y = nextInt(), z = nextInt();
            a = x + Math.max(b, c);                           // A today: yesterday was B or C
            b = y + Math.max(a, c);                           // but a already holds today's value
            c = z + Math.max(a, b);
        }
        System.out.println(Math.max(a, Math.max(b, c)));     // at most 10^5 * 10^4 = 10^9 < 2^31 - 1
    }
}
