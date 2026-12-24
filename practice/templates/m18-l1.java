import java.io.BufferedReader;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.StringTokenizer;

// Lesson 18.1 template: building a graph. First name the vertices and the edges, then store each
// vertex's neighbours where you can reach them in O(degree).
class GraphBuilding {
    // Invariant after the loop: adj.get(u) holds every v with an edge u-v, once per edge; an
    // undirected edge is stored at both ends. O(V + E) time and space.
    static List<List<Integer>> adjacencyLists(int n, int[][] edges, boolean directed) {
        List<List<Integer>> adj = new ArrayList<>(n);
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());     // n separate lists, never nCopies
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            if (!directed) adj.get(e[1]).add(e[0]);
        }
        return adj;
    }

    // Weighted edges {u, v, w}: each neighbour is an int[] {to, weight}.
    static List<List<int[]>> weightedLists(int n, int[][] edges, boolean directed) {
        List<List<int[]>> adj = new ArrayList<>(n);
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] e : edges) {
            adj.get(e[0]).add(new int[]{e[1], e[2]});
            if (!directed) adj.get(e[1]).add(new int[]{e[0], e[2]});
        }
        return adj;
    }

    // Arrays for speed (no boxing): count the degrees, allocate exact rows, then fill them.
    // Invariant of the fill: adj[v][0..fill[v]) holds the neighbours of v seen so far.
    static int[][] adjacencyArrays(int n, int[][] edges) {
        int[] deg = new int[n];
        for (int[] e : edges) { deg[e[0]]++; deg[e[1]]++; }
        int[][] adj = new int[n][];
        for (int v = 0; v < n; v++) adj[v] = new int[deg[v]];
        int[] fill = new int[n];
        for (int[] e : edges) {
            adj[e[0]][fill[e[0]]++] = e[1];
            adj[e[1]][fill[e[1]]++] = e[0];
        }
        return adj;
    }

    // CSR (compressed sparse row): the neighbours of v are to[start[v]] .. to[start[v + 1] - 1].
    // Returns {start, to}. Two flat int arrays, about 4 bytes per neighbour entry.
    static int[][] csr(int n, int[][] edges) {
        int[] start = new int[n + 1];
        for (int[] e : edges) { start[e[0] + 1]++; start[e[1] + 1]++; }
        for (int v = 0; v < n; v++) start[v + 1] += start[v];        // prefix sums of the degrees
        int[] next = Arrays.copyOf(start, n), to = new int[start[n]];
        for (int[] e : edges) {
            to[next[e[0]]++] = e[1];
            to[next[e[1]]++] = e[0];
        }
        return new int[][]{start, to};
    }

    // Judge style: "n m", then m lines "a b" with vertices numbered from 1 (CSES).
    static List<List<Integer>> readUndirected(BufferedReader in) throws IOException {
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken());
        List<List<Integer>> adj = new ArrayList<>(n);
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int i = 0; i < m; i++) {
            st = new StringTokenizer(in.readLine());
            int a = Integer.parseInt(st.nextToken()) - 1, b = Integer.parseInt(st.nextToken()) - 1;
            adj.get(a).add(b);
            adj.get(b).add(a);
        }
        return adj;
    }

    // Vertices named by strings (stations, words, accounts): give each new name the next index.
    static int idOf(Map<String, Integer> ids, String name) {
        return ids.computeIfAbsent(name, k -> ids.size());
    }

    // An implicit grid graph: a vertex is an open cell, its id is r * cols + c, and its neighbours
    // are computed on demand. Check the bounds before reading the cell.
    static final int[][] DIRS = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};   // up, down, left, right

    static List<Integer> gridNeighbours(char[][] grid, int id, char wall) {
        int rows = grid.length, cols = grid[0].length, r = id / cols, c = id % cols;
        List<Integer> out = new ArrayList<>(4);
        for (int[] d : DIRS) {
            int nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] != wall) out.add(nr * cols + nc);
        }
        return out;
    }
}
