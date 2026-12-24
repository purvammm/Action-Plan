// Wrong version w1 of CSES1640: Recording a value before looking for its partner (generated from the reference by tools/run-java.mjs)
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
            positionOf.putIfAbsent(a, i);                     // stored before the lookup
            Integer j = positionOf.get(x - a);
            if (j != null) {
                System.out.println(j + " " + i);
                return;
            }
        }
        System.out.println("IMPOSSIBLE");
    }
}
