// Wrong version w1 of ATDPE: The Knapsack 1 table, indexed by capacity (generated from the reference by tools/run-java.mjs)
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
        long[] best = new long[capacity + 1];                 // one entry per unit of capacity, as in Knapsack 1
        for (int i = 0; i < n; i++) {
            int weight = nextInt(), value = nextInt();
            for (int c = capacity; c >= weight; c--)
                best[c] = Math.max(best[c], best[c - weight] + value);
        }
        System.out.println(best[capacity]);
    }
}
