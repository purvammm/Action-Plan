import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static String next() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return tokens.nextToken();
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        StringBuilder out = new StringBuilder();
        int t = Integer.parseInt(next());
        while (t-- > 0) {
            int n = Integer.parseInt(next());          // per-case state lives inside the loop
            long total = 0;
            for (int i = 0; i < n; i++) total += Long.parseLong(next());
            out.append(total).append('\n');
        }
        System.out.print(out);                          // one write at the end
    }
}
