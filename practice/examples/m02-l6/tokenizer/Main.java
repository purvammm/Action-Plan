import java.io.*;
import java.util.*;

// Lesson 2.6 · the judge-style template the course's CSES pages use: one BufferedReader with a
// StringTokenizer for input, one StringBuilder for output, printed once at the end.
// Input: t, then t test cases; each is n followed by n ticket fares in paise.
// Output: for each test case, the total and the largest fare.
public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static String next() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return tokens.nextToken();
    }

    private static int nextInt() throws IOException { return Integer.parseInt(next()); }

    private static long nextLong() throws IOException { return Long.parseLong(next()); }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        StringBuilder out = new StringBuilder();
        int t = nextInt();
        for (int test = 1; test <= t; test++) {
            int n = nextInt();
            long total = 0;                            // fresh state for every test case
            long largest = Long.MIN_VALUE;
            for (int i = 0; i < n; i++) {
                long fare = nextLong();
                total += fare;
                largest = Math.max(largest, fare);
            }
            out.append("case ").append(test).append(": ").append(total).append(' ').append(largest).append('\n');
        }
        System.out.print(out);                         // one write for the whole output
    }
}
