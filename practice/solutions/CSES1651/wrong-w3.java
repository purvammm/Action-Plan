// Wrong version w3 of CSES1651: Applying each update position by position (generated from the reference by tools/run-java.mjs)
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
        long[] x = new long[n + 1];
        for (int i = 1; i <= n; i++) x[i] = nextInt();
        StringBuilder out = new StringBuilder();
        for (int j = 0; j < q; j++) {
            if (nextInt() == 1) {
                int a = nextInt(), b = nextInt(), u = nextInt();
                for (int i = a; i <= b; i++) x[i] += u;          // O(b - a) per update
            } else out.append(x[nextInt()]).append('\n');
        }
        System.out.print(out);
    }
}
