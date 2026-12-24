// Wrong version w4 of RS36: Recursion without a table (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    static int[] v;

    static long best(int i, int j) {                                // solves the same blocks again and again
        if (i == j) return v[i];
        return Math.max(v[i] - best(i + 1, j), v[j] - best(i, j - 1));
    }

    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        StringTokenizer st = new StringTokenizer(in.readLine());
        v = new int[n];
        for (int i = 0; i < n; i++) v[i] = Integer.parseInt(st.nextToken());
        System.out.println(best(0, n - 1));
    }
}
