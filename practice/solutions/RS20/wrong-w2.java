// Wrong version w2 of RS20: Joining stations and measuring groups in stations (generated from the reference by tools/run-java.mjs)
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
        Map<Integer, Integer> index = new HashMap<>();             // station code -> station number
        List<int[]> trains = new ArrayList<>();
        for (int t = 0; t < n; t++) {
            int k = nextInt();
            int[] stops = new int[k];
            for (int j = 0; j < k; j++) {
                int code = nextInt();
                Integer id = index.get(code);
                if (id == null) { id = index.size(); index.put(code, id); }
                stops[j] = id;
            }
            trains.add(stops);
        }
        int m = index.size();
        parent = new int[m];
        size = new int[m];
        for (int s = 0; s < m; s++) { parent[s] = s; size[s] = 1; }
        int groups = m;
        for (int[] stops : trains)
            for (int j = 1; j < stops.length; j++) {                 // a train joins all of its stations
                int a = find(stops[0]), b = find(stops[j]);
                if (a == b) continue;
                if (size[a] < size[b]) { int tmp = a; a = b; b = tmp; }
                parent[b] = a;
                size[a] += size[b];
                groups--;
            }
        int largest = 0;
        for (int s = 0; s < m; s++) if (parent[s] == s) largest = Math.max(largest, size[s]);
        System.out.println(groups + " " + largest);
    }
}
