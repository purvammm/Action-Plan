// Wrong version w1 of ATDPD: An int table (generated from the reference by tools/run-java.mjs)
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
        int n = nextInt(), capacity = nextInt();
        int[] best = new int[capacity + 1];               // each value fits in an int, so the table is int
        // Invariant: after item i, best[c] is the most value of a subset of items 0..i whose total
        // weight is at most c (the empty subset gives 0, so the table starts at 0).
        for (int i = 0; i < n; i++) {
            int weight = nextInt(), value = nextInt();
            for (int c = capacity; c >= weight; c--)      // downwards, so best[c - weight] does not use item i yet
                best[c] = Math.max(best[c], best[c - weight] + value);
        }
        System.out.println(best[capacity]);               // up to 100 * 10^9 = 10^11, so a long
    }
}
