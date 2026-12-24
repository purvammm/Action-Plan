import java.util.*;

// Lesson 19.2 · A rake's coaches carry class letters, and the yard may swap the coaches at certain
// pairs of positions as often as it likes. Swaps chain: positions joined by any sequence of swap
// pairs can be put in every possible order. So sort the letters of each group of positions and
// write them back into that group's positions from left to right.
public class CoachOrder {
    static int[] parent, size;

    static int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];                 // path halving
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

    static String smallest(String rake, int[][] swaps) {
        int n = rake.length();
        parent = new int[n];
        size = new int[n];
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
        for (int[] s : swaps) union(s[0], s[1]);
        Map<Integer, List<Integer>> positions = new LinkedHashMap<>();   // root -> its positions, ascending
        for (int i = 0; i < n; i++) positions.computeIfAbsent(find(i), r -> new ArrayList<>()).add(i);
        char[] out = new char[n];
        for (List<Integer> group : positions.values()) {
            char[] letters = new char[group.size()];
            for (int k = 0; k < letters.length; k++) letters[k] = rake.charAt(group.get(k));
            Arrays.sort(letters);
            for (int k = 0; k < letters.length; k++) out[group.get(k)] = letters[k];
            System.out.println("  positions " + group + " get " + new String(letters));
        }
        return new String(out);
    }

    public static void main(String[] args) {
        String rake = "SGBAHSGA";
        int[][] swaps = {{0, 3}, {1, 2}, {3, 7}, {4, 6}, {2, 5}};
        System.out.println("rake " + rake + ", swaps " + Arrays.deepToString(swaps));
        System.out.println("smallest order: " + smallest(rake, swaps));
    }
}
