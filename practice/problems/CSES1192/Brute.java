import java.io.*;
import java.util.*;

// A different method for the hidden tests: union-find over the floor cells, joining each cell
// with its floor neighbour to the right and below, then counting the distinct roots.
public class Brute {
    static int[] parent;

    static int find(int x) {
        while (parent[x] != x) x = parent[x];
        return x;
    }

    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken());
        char[][] map = new char[n][];
        for (int r = 0; r < n; r++) map[r] = in.readLine().toCharArray();
        parent = new int[n * m];
        for (int i = 0; i < n * m; i++) parent[i] = i;
        for (int r = 0; r < n; r++) for (int c = 0; c < m; c++) {
            if (map[r][c] != '.') continue;
            if (c + 1 < m && map[r][c + 1] == '.') parent[find(r * m + c)] = find(r * m + c + 1);
            if (r + 1 < n && map[r + 1][c] == '.') parent[find(r * m + c)] = find((r + 1) * m + c);
        }
        Set<Integer> roots = new HashSet<>();
        for (int r = 0; r < n; r++) for (int c = 0; c < m; c++) if (map[r][c] == '.') roots.add(find(r * m + c));
        System.out.println(roots.size());
    }
}
