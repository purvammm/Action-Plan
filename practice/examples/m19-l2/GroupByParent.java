import java.util.*;

// Lesson 19.2 · Try it: grouping positions by parent[i] instead of by find(i).
public class GroupByParent {
    static int[] parent, size;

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

    static String smallest(String rake, int[][] swaps, boolean byFind) {
        int n = rake.length();
        parent = new int[n];
        size = new int[n];
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
        for (int[] s : swaps) union(s[0], s[1]);
        Map<Integer, List<Integer>> positions = new LinkedHashMap<>();
        for (int i = 0; i < n; i++) positions.computeIfAbsent(byFind ? find(i) : parent[i], r -> new ArrayList<>()).add(i);
        char[] out = new char[n];
        for (List<Integer> group : positions.values()) {
            char[] letters = new char[group.size()];
            for (int k = 0; k < letters.length; k++) letters[k] = rake.charAt(group.get(k));
            Arrays.sort(letters);
            for (int k = 0; k < letters.length; k++) out[group.get(k)] = letters[k];
        }
        return new String(out);
    }

    public static void main(String[] args) {
        int[][] swaps = {{0, 1}, {2, 3}, {1, 3}};
        System.out.println("grouped by parent[i]: " + smallest("DCBA", swaps, false));
        System.out.println("grouped by find(i):   " + smallest("DCBA", swaps, true));
    }
}
