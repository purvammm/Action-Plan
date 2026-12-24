// Wrong version w1 of RS33: Ending each stay one minute early (generated from the reference by tools/run-java.mjs)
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
        int[] change = new int[MAX + 2];             // change[t]: arrivals at t minus leavers just before t
        for (int i = 0; i < n; i++) {
            int a = nextInt(), b = nextInt();
            change[a]++;
            change[b]--;                             // treats minute b as already gone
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
