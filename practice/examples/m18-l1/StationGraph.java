import java.io.BufferedReader;
import java.io.IOException;
import java.io.StringReader;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.StringTokenizer;

// Lesson 18.1: one Rail Saathi network read in the judge format (n m, then m lines "a b minutes" with
// stations numbered from 1), stored as an edge list, an adjacency matrix, adjacency lists, weighted
// lists and two flat arrays (CSR). Run:  java --source 21 StationGraph.java
public class StationGraph {
    static final String[] NAME = {"Ahmedabad", "Anand", "Vadodara", "Bharuch", "Surat", "Rajkot"};
    static final String INPUT = """
            6 6
            1 2 55
            2 3 30
            3 4 60
            5 4 55
            1 6 210
            1 3 95
            """;

    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new StringReader(INPUT));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken());
        int[][] edges = new int[m][];
        for (int i = 0; i < m; i++) {
            st = new StringTokenizer(in.readLine());
            int a = Integer.parseInt(st.nextToken()) - 1;      // the input counts from 1, arrays from 0
            int b = Integer.parseInt(st.nextToken()) - 1;
            edges[i] = new int[]{a, b, Integer.parseInt(st.nextToken())};
        }
        System.out.println("edge list: " + Arrays.deepToString(edges));

        // Adjacency matrix: O(1) "is there a direct train?", but n * n cells.
        boolean[][] direct = new boolean[n][n];
        for (int[] e : edges) direct[e[0]][e[1]] = direct[e[1]][e[0]] = true;
        System.out.println("matrix row of Anand: " + row(direct[1]));
        System.out.println("direct Anand-Surat? " + direct[1][4] + ", direct Anand-Vadodara? " + direct[1][2]);

        // Adjacency lists: every undirected edge is stored at both ends.
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            adj.get(e[1]).add(e[0]);
        }
        System.out.println("adjacency lists: " + adj);

        // Weighted lists: each neighbour is an int[] {station, minutes}.
        List<List<int[]>> timed = new ArrayList<>();
        for (int v = 0; v < n; v++) timed.add(new ArrayList<>());
        for (int[] e : edges) {
            timed.get(e[0]).add(new int[]{e[1], e[2]});
            timed.get(e[1]).add(new int[]{e[0], e[2]});
        }
        StringBuilder from = new StringBuilder("from Vadodara:");
        for (int[] x : timed.get(2)) from.append(' ').append(NAME[x[0]]).append(' ').append(x[1]).append(" min,");
        from.setLength(from.length() - 1);
        System.out.println(from);

        // CSR: count the degrees, turn them into start offsets, then drop each neighbour into place.
        int[] start = new int[n + 1];
        for (int[] e : edges) { start[e[0] + 1]++; start[e[1] + 1]++; }
        for (int v = 0; v < n; v++) start[v + 1] += start[v];
        int[] next = Arrays.copyOf(start, n), to = new int[2 * m];
        for (int[] e : edges) {
            to[next[e[0]]++] = e[1];
            to[next[e[1]]++] = e[0];
        }
        System.out.println("CSR start = " + Arrays.toString(start));
        System.out.println("CSR to    = " + Arrays.toString(to));
        StringBuilder csr = new StringBuilder("neighbours of Vadodara from CSR:");
        for (int k = start[2]; k < start[3]; k++) csr.append(' ').append(NAME[to[k]]);
        System.out.println(csr);

        int[] degree = new int[n];
        for (int v = 0; v < n; v++) degree[v] = adj.get(v).size();
        System.out.println("degrees " + Arrays.toString(degree) + ", sum " + Arrays.stream(degree).sum() + " = 2 x " + m + " edges");

        // With only the edge list, finding Surat's neighbours means reading every edge.
        int read = 0;
        List<String> surat = new ArrayList<>();
        for (int[] e : edges) {
            read++;
            if (e[0] == 4) surat.add(NAME[e[1]]);
            if (e[1] == 4) surat.add(NAME[e[0]]);
        }
        System.out.println("Surat's neighbours from the edge list: " + surat + " after reading " + read + " edges");
    }

    static String row(boolean[] r) {
        StringBuilder sb = new StringBuilder();
        for (boolean b : r) sb.append(b ? '1' : '0');
        return sb.toString();
    }
}
