import java.io.*;
import java.util.*;

// The Java toolbox's standard judge-style template: one BufferedReader with a StringTokenizer for
// input, one StringBuilder for output, printed once. next() returns null at the end of the input,
// so the same helper also reads "until there is no more input".
// Example task (Rail Saathi): n stations with the passengers who boarded at each, then q queries
// "l r" (1-based, inclusive); print the passengers who boarded at stations l..r, one per line.
// Run: java --source 21 Main.java < input.txt
public class Main {
    static BufferedReader in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
    static StringTokenizer tokens;

    static String next() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) {
            String line = in.readLine();
            if (line == null) return null;            // end of input
            tokens = new StringTokenizer(line);
        }
        return tokens.nextToken();
    }
    static int nextInt() throws IOException { return Integer.parseInt(next()); }
    static long nextLong() throws IOException { return Long.parseLong(next()); }

    public static void main(String[] args) throws IOException {
        int n = nextInt(), q = nextInt();
        long[] prefix = new long[n + 1];              // prefix[i] = sum of the first i counts
        for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + nextLong();
        StringBuilder out = new StringBuilder();
        for (int k = 0; k < q; k++) {
            int l = nextInt(), r = nextInt();
            out.append(prefix[r] - prefix[l - 1]).append('\n');
        }
        System.out.print(out);                        // one write for the whole output
    }
}
