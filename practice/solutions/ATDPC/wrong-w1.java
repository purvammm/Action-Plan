// Wrong version w1 of ATDPC: Each day the best activity not done yesterday (generated from the reference by tools/run-java.mjs)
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
        int total = 0, yesterday = -1;
        for (int i = 0; i < n; i++) {
            int[] g = {nextInt(), nextInt(), nextInt()};
            int pick = -1;
            for (int k = 0; k < 3; k++)                       // the best activity not done yesterday
                if (k != yesterday && (pick < 0 || g[k] > g[pick])) pick = k;
            total += g[pick];
            yesterday = pick;
        }
        System.out.println(total);
    }
}
