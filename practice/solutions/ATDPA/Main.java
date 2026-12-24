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
        int[] h = new int[n];
        for (int i = 0; i < n; i++) h[i] = nextInt();
        int[] cost = new int[n];                      // cost[i]: the least total cost to reach stone i from stone 0
        cost[1] = Math.abs(h[1] - h[0]);              // stone 1 can only be reached from stone 0 (n >= 2)
        // Invariant: when stone i is reached, cost[0..i) is final.
        for (int i = 2; i < n; i++) {
            cost[i] = Math.min(cost[i - 1] + Math.abs(h[i] - h[i - 1]),     // the last jump was one stone
                               cost[i - 2] + Math.abs(h[i] - h[i - 2]));    // or two stones
        }
        System.out.println(cost[n - 1]);              // at most 99 999 * 9 999 < 2^31 - 1, so an int is enough
    }
}
