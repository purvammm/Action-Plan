// Wrong version w1 of CSES1647: Scanning every range (generated from the reference by tools/run-java.mjs)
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
        int n = nextInt(), q = nextInt();
        int[] x = new int[n];
        for (int i = 0; i < n; i++) x[i] = nextInt();
        StringBuilder out = new StringBuilder();
        for (int j = 0; j < q; j++) {
            int a = nextInt() - 1, b = nextInt() - 1;
            int best = x[a];
            for (int i = a + 1; i <= b; i++) best = Math.min(best, x[i]);   // O(b - a) per query
            out.append(best).append('\n');
        }
        System.out.print(out);
    }
}
