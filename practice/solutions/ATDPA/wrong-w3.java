// Wrong version w3 of ATDPA: Plain recursion without memoisation (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;
    static int[] h;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    static int cheapestFrom(int i) {                          // the least cost from stone i to the last stone
        if (i == h.length - 1) return 0;
        int best = Math.abs(h[i + 1] - h[i]) + cheapestFrom(i + 1);
        if (i + 2 < h.length) best = Math.min(best, Math.abs(h[i + 2] - h[i]) + cheapestFrom(i + 2));
        return best;
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt();
        h = new int[n];
        for (int i = 0; i < n; i++) h[i] = nextInt();
        System.out.println(cheapestFrom(0));
    }
}
