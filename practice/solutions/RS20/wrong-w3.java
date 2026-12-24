// Wrong version w3 of RS20: Merging without checking the roots (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;
    private static int[] parent, size;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    private static int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];                       // path halving
            x = parent[x];
        }
        return x;
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt();
        parent = new int[n];
        size = new int[n];
        for (int t = 0; t < n; t++) { parent[t] = t; size[t] = 1; }
        int groups = n;
        Map<Integer, Integer> firstTrain = new HashMap<>();      // station -> the first train seen there
        // Invariant: after train t is read, two trains among 0..t have the same root exactly when a chain
        // of shared stations links them, and groups is the number of distinct roots among all n trains.
        for (int t = 0; t < n; t++) {
            int k = nextInt();
            for (int j = 0; j < k; j++) {
                Integer other = firstTrain.putIfAbsent(nextInt(), t);
                if (other == null) continue;                     // first train at this station
                int a = find(other), b = find(t);
                if (size[a] < size[b]) { int tmp = a; a = b; b = tmp; }
                parent[b] = a;                                   // the smaller group joins the larger
                size[a] += size[b];
                groups--;
            }
        }
        int largest = 0;
        for (int t = 0; t < n; t++) if (parent[t] == t) largest = Math.max(largest, size[t]);
        System.out.println(groups + " " + largest);
    }
}
