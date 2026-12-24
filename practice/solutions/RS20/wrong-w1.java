// Wrong version w1 of RS20: Linking every pair of trains at a station (generated from the reference by tools/run-java.mjs)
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
        while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }
        return x;
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt();
        parent = new int[n];
        size = new int[n];
        for (int t = 0; t < n; t++) { parent[t] = t; size[t] = 1; }
        Map<Integer, List<Integer>> trainsAt = new HashMap<>();      // station -> every train that stops there
        for (int t = 0; t < n; t++) {
            int k = nextInt();
            for (int j = 0; j < k; j++) trainsAt.computeIfAbsent(nextInt(), s -> new ArrayList<>()).add(t);
        }
        int groups = n;
        for (List<Integer> here : trainsAt.values())
            for (int x = 0; x < here.size(); x++)
                for (int y = x + 1; y < here.size(); y++) {             // every pair of trains at this station
                    int a = find(here.get(x)), b = find(here.get(y));
                    if (a == b) continue;
                    if (size[a] < size[b]) { int tmp = a; a = b; b = tmp; }
                    parent[b] = a;
                    size[a] += size[b];
                    groups--;
                }
        int largest = 0;
        for (int t = 0; t < n; t++) if (parent[t] == t) largest = Math.max(largest, size[t]);
        System.out.println(groups + " " + largest);
    }
}
