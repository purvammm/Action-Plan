import java.util.*;

// Lesson 19.3 · Try it: five stations, five segments with opening years. Add the segments in
// order of year; the year in which P and T first share a root is the answer.
public class ConnectYear {
    static int[] parent = {0, 1, 2, 3, 4}, size = {1, 1, 1, 1, 1};

    static int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }

    static void union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return;
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
    }

    public static void main(String[] args) {
        String names = "PQRST";                            // P = 0, Q = 1, R = 2, S = 3, T = 4
        int[][] segments = {{0, 1, 2001}, {1, 2, 2010}, {2, 4, 2003}, {0, 3, 2005}, {3, 4, 2008}};
        int[][] byYear = segments.clone();
        Arrays.sort(byYear, Comparator.comparingInt(s -> s[2]));
        for (int[] s : byYear) {
            union(s[0], s[1]);
            if (find(0) == find(4)) {
                System.out.println("P and T first connected in " + s[2] + ", by " + names.charAt(s[0]) + "-" + names.charAt(s[1]));
                return;
            }
        }
    }
}
