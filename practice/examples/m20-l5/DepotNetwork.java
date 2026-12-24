import java.util.*;

/**
 * Lesson 20.5 · connect seven Rail Saathi depots in Gujarat with optical fibre laid along existing
 * tracks, as cheaply as possible (costs in ₹ lakh). Kruskal (sorted links plus union-find) and
 * Prim (a heap of links leaving the tree) find the same total. Then two checks: the n - 1 cheapest
 * links are not a tree, and the lightest link across every cut of the depots is in the tree.
 */
public class DepotNetwork {
    static final String[] DEPOT = {"Ahmedabad", "Gandhinagar", "Vadodara", "Anand", "Bharuch", "Surat", "Rajkot"};

    public static void main(String[] args) {
        int n = DEPOT.length;
        int[][] links = {
            {0, 1, 3}, {0, 3, 7}, {0, 6, 21}, {0, 2, 10}, {1, 6, 24}, {3, 2, 4},
            {2, 4, 8}, {3, 4, 11}, {4, 5, 6}, {2, 5, 15}, {6, 5, 30}
        };

        // Kruskal. Invariant: the links taken so far belong to some minimum spanning tree, and
        // union-find groups the depots they already connect.
        int[][] sorted = links.clone();
        Arrays.sort(sorted, Comparator.comparingInt(l -> l[2]));
        int[] parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
        List<int[]> tree = new ArrayList<>();
        List<String> taken = new ArrayList<>(), skipped = new ArrayList<>();
        long total = 0;
        for (int[] l : sorted) {
            int a = find(parent, l[0]), b = find(parent, l[1]);
            if (a == b) { skipped.add(name(l)); continue; }        // both ends already connected: a loop
            parent[a] = b;
            tree.add(l);
            taken.add(name(l));
            total += l[2];
        }
        System.out.println("Kruskal takes: " + String.join(", ", taken) + "; total " + total);
        System.out.println("Kruskal skips: " + String.join(", ", skipped));

        // Prim with a heap of {cost, depot}, lazy deletion of depots already in the tree.
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] l : links) { adj.get(l[0]).add(new int[]{l[1], l[2]}); adj.get(l[1]).add(new int[]{l[0], l[2]}); }
        boolean[] inTree = new boolean[n];
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt((int[] e) -> e[0]).thenComparingInt(e -> e[1]));
        pq.add(new int[]{0, 0});
        List<String> added = new ArrayList<>();
        long primTotal = 0;
        while (!pq.isEmpty()) {
            int[] top = pq.poll();
            int u = top[1];
            if (inTree[u]) continue;                                // a heavier link to a depot already in
            inTree[u] = true;
            primTotal += top[0];
            if (u != 0) added.add(DEPOT[u] + " " + top[0]);
            for (int[] e : adj.get(u)) if (!inTree[e[0]]) pq.add(new int[]{e[1], e[0]});
        }
        System.out.println("Prim from Ahmedabad adds: " + String.join(", ", added) + "; total " + primTotal);

        // The n - 1 cheapest links: a loop and a depot left out.
        int[] p2 = new int[n];
        for (int i = 0; i < n; i++) p2[i] = i;
        long cheap = 0;
        boolean loop = false;
        for (int i = 0; i < n - 1; i++) {
            int a = find(p2, sorted[i][0]), b = find(p2, sorted[i][1]);
            if (a == b) loop = true; else p2[a] = b;
            cheap += sorted[i][2];
        }
        Set<Integer> groups = new HashSet<>();
        for (int i = 0; i < n; i++) groups.add(find(p2, i));
        System.out.println("the " + (n - 1) + " cheapest links cost " + cheap + ", close a loop: " + loop + ", leave " + groups.size() + " separate groups");

        // Cut property: for every split of the depots into two non-empty sides, the lightest link
        // crossing the split is a tree link (all costs here are different).
        int cuts = 0;
        boolean holds = true;
        for (int mask = 1; mask < (1 << n) - 1; mask++) {
            if ((mask & 1) == 0) continue;                          // count each split once: Ahmedabad on side 1
            cuts++;
            int[] lightest = null;
            for (int[] l : links) {
                boolean crosses = ((mask >> l[0]) & 1) != ((mask >> l[1]) & 1);
                if (crosses && (lightest == null || l[2] < lightest[2])) lightest = l;
            }
            holds &= tree.contains(lightest);
        }
        System.out.println("the lightest link across each of the " + cuts + " cuts is in the tree: " + holds);
    }

    static int find(int[] parent, int x) {
        while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }
        return x;
    }

    static String name(int[] l) {
        return DEPOT[l[0]] + "-" + DEPOT[l[1]] + " " + l[2];
    }
}
