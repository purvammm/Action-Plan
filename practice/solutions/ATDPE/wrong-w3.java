// Wrong version w3 of ATDPE: Stopping at the first value that does not fit (generated from the reference by tools/run-java.mjs)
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
        long capacity = nextInt();                        // up to 10^9: too large to index a table by
        int[] weight = new int[n], value = new int[n];
        int totalValue = 0;                               // at most 100 * 1000 = 10^5: small enough to index by
        for (int i = 0; i < n; i++) {
            weight[i] = nextInt();
            value[i] = nextInt();
            totalValue += value[i];
        }
        final long NONE = Long.MAX_VALUE / 2;             // no subset found yet; adding a weight cannot wrap around
        long[] minWeight = new long[totalValue + 1];      // minWeight[s]: the least weight of a subset worth exactly s
        Arrays.fill(minWeight, NONE);
        minWeight[0] = 0;                                 // the empty subset
        // Invariant: after item i, minWeight[s] is the least total weight of a subset of items 0..i whose
        // values add up to exactly s, or NONE if no such subset exists.
        for (int i = 0; i < n; i++)
            for (int s = totalValue; s >= value[i]; s--)  // downwards, so minWeight[s - value[i]] does not use item i yet
                minWeight[s] = Math.min(minWeight[s], minWeight[s - value[i]] + weight[i]);   // sums reach 10^11: long
        int best = 0;
        for (int s = 0; s <= totalValue; s++) {
            if (minWeight[s] > capacity) break;           // assumes larger values always weigh more
            best = s;
        }
        System.out.println(best);
    }
}
