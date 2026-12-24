// Wrong version w1 of CSES1648: A prefix-sum array rebuilt after every update (generated from the reference by tools/run-java.mjs)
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
        long[] value = new long[n + 1];
        for (int i = 1; i <= n; i++) value[i] = nextInt();
        long[] prefix = new long[n + 1];
        for (int i = 1; i <= n; i++) prefix[i] = prefix[i - 1] + value[i];
        StringBuilder out = new StringBuilder();
        for (int j = 0; j < q; j++) {
            if (nextInt() == 1) {
                int k = nextInt(), u = nextInt();
                value[k] = u;
                for (int i = 1; i <= n; i++) prefix[i] = prefix[i - 1] + value[i];   // O(n) per update
            } else {
                int a = nextInt(), b = nextInt();
                out.append(prefix[b] - prefix[a - 1]).append('\n');
            }
        }
        System.out.print(out);
    }
}
