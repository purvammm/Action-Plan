import java.util.*;

// Lesson 19.1 · Rail Saathi builds its network one track segment at a time. Which stations can
// already reach each other? A union-find keeps one tree per group of stations: union by size
// (the smaller tree goes under the larger root; on a tie, b's root goes under a's) and full path
// compression in find.
public class StationGroups {
    static final String[] NAME = {"Ahmedabad", "Vadodara", "Surat", "Mumbai", "Pune", "Nashik", "Rajkot", "Jamnagar", "Bhuj"};
    static int[] parent = new int[NAME.length], size = new int[NAME.length];
    static int groups = NAME.length;

    static int find(int x) {
        if (parent[x] != x) parent[x] = find(parent[x]);   // point x straight at the root
        return parent[x];
    }

    static boolean union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return false;                         // already one group
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
        groups--;
        return true;
    }

    public static void main(String[] args) {
        for (int i = 0; i < NAME.length; i++) { parent[i] = i; size[i] = 1; }
        int[][] segments = {{0, 1}, {1, 2}, {6, 7}, {2, 3}, {4, 5}, {3, 0}, {3, 4}};
        for (int[] s : segments) {
            boolean joined = union(s[0], s[1]);
            System.out.printf("%-20s %-15s groups %d%n", NAME[s[0]] + "-" + NAME[s[1]], joined ? "joined" : "already joined", groups);
        }
        System.out.println("parent = " + Arrays.toString(parent));
        StringBuilder roots = new StringBuilder();
        for (int i = 0; i < NAME.length; i++)
            if (parent[i] == i) roots.append(roots.isEmpty() ? "" : ", ").append(NAME[i]).append(" ").append(size[i]);
        System.out.println("sizes at the roots: " + roots);
        System.out.println("find(Nashik) walks Nashik -> " + NAME[parent[5]] + " -> " + NAME[parent[parent[5]]] + " and returns " + NAME[find(5)]);
        System.out.println("parent = " + Arrays.toString(parent));
        System.out.println("Surat and Nashik connected: " + (find(2) == find(5)) + "; Surat and Jamnagar connected: " + (find(2) == find(7)));
    }
}
