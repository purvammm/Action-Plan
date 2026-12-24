// Wrong version w3 of CSES1666: Union-find without path compression or union by size (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static int[] parent;

    private static int find(int v) {
        while (parent[v] != v) v = parent[v];                  // walks the whole path every time
        return v;
    }

    private static boolean union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return false;
        parent[rb] = ra;                                       // no thought about which tree is taller
        return true;
    }

    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken());
        parent = new int[n + 1];
        for (int v = 1; v <= n; v++) parent[v] = v;
        for (int i = 0; i < m; i++) {
            st = new StringTokenizer(in.readLine());
            union(Integer.parseInt(st.nextToken()), Integer.parseInt(st.nextToken()));
        }
        StringBuilder roads = new StringBuilder();
        int k = 0;
        for (int v = 2; v <= n; v++) if (union(1, v)) { roads.append(1).append(' ').append(v).append('\n'); k++; }
        System.out.print(k + "\n" + roads);
    }
}
