// Wrong version w1 of ATDPA: Always taking the cheaper next jump (generated from the reference by tools/run-java.mjs)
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
        int i = 0, total = 0;
        while (i < n - 1) {                                   // take whichever next jump is cheaper
            int one = Math.abs(h[i + 1] - h[i]);
            if (i + 2 < n && Math.abs(h[i + 2] - h[i]) <= one) {
                total += Math.abs(h[i + 2] - h[i]);
                i += 2;
            } else {
                total += one;
                i += 1;
            }
        }
        System.out.println(total);
    }
}
