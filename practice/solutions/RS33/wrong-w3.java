// Wrong version w3 of RS33: An array one cell too short (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    static final int MAX = 1_000_000;                // the last minute that can be logged
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt();
        int[] change = new int[MAX + 1];             // one cell for each minute 0..MAX
        for (int i = 0; i < n; i++) {
            int a = nextInt(), b = nextInt();
            change[a]++;
            change[b + 1]--;                         // still present at minute b, gone from b + 1
        }
        int present = 0, best = 0, bestMinute = 0;
        // Invariant: after minute t, present is the number of passengers on the platform at minute t,
        // and bestMinute is the earliest minute in 0..t with the largest count, best.
        for (int t = 0; t <= MAX; t++) {
            present += change[t];
            if (present > best) {                    // strictly more: a tie keeps the earlier minute
                best = present;
                bestMinute = t;
            }
        }
        System.out.println(bestMinute + " " + best);
    }
}
