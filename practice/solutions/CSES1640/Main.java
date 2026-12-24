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
        int n = nextInt(), x = nextInt();
        Map<Integer, Integer> positionOf = new HashMap<>(2 * n);
        // Invariant: before position i is read, positionOf maps every value at positions 1..i-1 to a
        // position where it occurs, and no two of those positions have values that sum to x.
        for (int i = 1; i <= n; i++) {
            int a = nextInt();
            Integer j = positionOf.get(x - a);                // a partner seen earlier, never i itself
            if (j != null) {
                System.out.println(j + " " + i);
                return;
            }
            positionOf.putIfAbsent(a, i);
        }
        System.out.println("IMPOSSIBLE");
    }
}
