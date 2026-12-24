import java.util.*;

/** Lesson 20.5 · predict the weight of the minimum spanning tree and the edges Kruskal skips. */
public class KruskalPredict {
    public static void main(String[] args) {
        int n = 5;
        int[][] edges = {{0, 1, 4}, {1, 2, 3}, {0, 2, 5}, {2, 3, 2}, {3, 4, 7}, {1, 4, 6}, {2, 4, 8}};
        int[][] sorted = edges.clone();
        Arrays.sort(sorted, Comparator.comparingInt(e -> e[2]));
        int[] parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
        long total = 0;
        List<String> skipped = new ArrayList<>();
        for (int[] e : sorted) {
            int a = find(parent, e[0]), b = find(parent, e[1]);
            if (a == b) { skipped.add(e[0] + "-" + e[1]); continue; }
            parent[a] = b;
            total += e[2];
        }
        System.out.println("total " + total + ", skipped " + skipped);
    }

    static int find(int[] parent, int x) {
        while (parent[x] != x) x = parent[x];
        return x;
    }
}
