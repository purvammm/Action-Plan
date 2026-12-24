import java.util.*;

// Lesson 19.3 · Rail Saathi's history: each track segment opened in some year. Adding segments in
// order of opening year, a union-find counts the groups after every year, and every root also
// keeps the total daily passengers of its group (extra data per set, combined on each merge).
// The first year in which two stations share a root is the year they first became connected.
public class OpeningYears {
    static final String[] NAME = {"Ahmedabad", "Vadodara", "Surat", "Mumbai", "Pune", "Nashik", "Rajkot", "Bhuj"};
    static final int[] PASSENGERS = {95, 60, 80, 300, 110, 40, 35, 15};     // thousands per day
    static int[] parent, size;
    static long[] riders;                                                   // valid at roots only

    static int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];                                  // path halving
            x = parent[x];
        }
        return x;
    }

    static boolean union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return false;                                         // nothing to combine
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
        riders[ra] += riders[rb];                                           // the new root carries both totals
        return true;
    }

    public static void main(String[] args) {
        int n = NAME.length;
        parent = new int[n];
        size = new int[n];
        riders = new long[n];
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; riders[i] = PASSENGERS[i]; }
        int[][] segments = {{0, 1, 1998}, {2, 3, 1995}, {4, 5, 2001}, {1, 2, 2004}, {3, 5, 2009},
                            {6, 7, 2003}, {0, 6, 2012}, {3, 4, 2015}, {1, 3, 2018}};    // {a, b, year}
        int[][] byYear = segments.clone();
        Arrays.sort(byYear, Comparator.comparingInt(s -> s[2]));
        int groups = n, largest = 1;
        long largestRiders = 0;
        int ahmedabadPune = -1;
        for (int[] s : byYear) {
            boolean joined = union(s[0], s[1]);
            if (joined) {
                groups--;
                int r = find(s[0]);
                if (size[r] > largest || (size[r] == largest && riders[r] > largestRiders)) { largest = size[r]; largestRiders = riders[r]; }
            }
            if (ahmedabadPune == -1 && find(0) == find(4)) ahmedabadPune = s[2];
            System.out.printf("%d %-18s %-14s groups %d, largest %d stations (%d thousand a day)%n",
                    s[2], NAME[s[0]] + "-" + NAME[s[1]], joined ? "joins" : "already joined", groups, largest, largestRiders);
        }
        System.out.println("Ahmedabad and Pune first connected in " + ahmedabadPune);
    }
}
