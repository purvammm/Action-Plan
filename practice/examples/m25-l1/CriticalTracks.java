import java.util.*;

public class CriticalTracks {
    static final String[] NAME = {"Ahmedabad", "Vadodara", "Anand", "Bharuch", "Surat", "Navsari", "Valsad", "Vapi", "Daman"};
    // Two-way track segments. The last two both join Vapi and Daman: a doubled track.
    static final int[][] SEGMENTS = {{0, 1}, {1, 2}, {2, 0}, {1, 3}, {3, 4}, {4, 5}, {5, 3}, {5, 6}, {6, 7}, {7, 8}, {7, 8}};

    static List<List<int[]>> adj;                               // adj[u] holds {v, segment id}
    static int[] disc, low;
    static int timer;
    static boolean[] cut;
    static List<Integer> bridges;
    static boolean skipByStation;                               // the version that skips the parent station

    // Invariant: when dfs(u) returns, low[u] is the smallest discovery time reachable from u's
    // subtree by tree edges down and at most one other segment up.
    static void dfs(int u, int parentStation, int parentSegment) {
        disc[u] = low[u] = timer++;
        int children = 0;
        for (int[] e : adj.get(u)) {
            int v = e[0], id = e[1];
            if (skipByStation ? v == parentStation : id == parentSegment) continue;   // the way we came in
            if (disc[v] == -1) {
                children++;
                dfs(v, u, id);
                low[u] = Math.min(low[u], low[v]);
                if (low[v] > disc[u]) bridges.add(id);                    // nothing below v climbs to u or above
                if (parentSegment != -1 && low[v] >= disc[u]) cut[u] = true;   // v's subtree cannot get round u
            } else {
                low[u] = Math.min(low[u], disc[v]);                        // a segment back to an earlier station
            }
        }
        if (parentSegment == -1 && children >= 2) cut[u] = true;          // the root: two subtrees meet only at it
    }

    static void run(boolean byStation) {
        int n = NAME.length;
        adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int id = 0; id < SEGMENTS.length; id++) {
            adj.get(SEGMENTS[id][0]).add(new int[]{SEGMENTS[id][1], id});
            adj.get(SEGMENTS[id][1]).add(new int[]{SEGMENTS[id][0], id});
        }
        disc = new int[n];
        low = new int[n];
        Arrays.fill(disc, -1);
        cut = new boolean[n];
        bridges = new ArrayList<>();
        timer = 0;
        skipByStation = byStation;
        for (int s = 0; s < n; s++) if (disc[s] == -1) dfs(s, -1, -1);
    }

    static String segment(int id) { return NAME[SEGMENTS[id][0]] + "-" + NAME[SEGMENTS[id][1]]; }

    public static void main(String[] args) {
        run(false);
        System.out.println("station    disc  low");
        for (int u = 0; u < NAME.length; u++) System.out.printf("%-10s %4d %4d%n", NAME[u], disc[u], low[u]);
        List<String> b = new ArrayList<>(), c = new ArrayList<>();
        for (int id : bridges) b.add(segment(id));
        for (int u = 0; u < NAME.length; u++) if (cut[u]) c.add(NAME[u]);
        System.out.println("critical segments (bridges): " + String.join(", ", b));
        System.out.println("critical junctions (cut vertices): " + String.join(", ", c));

        Set<Integer> right = new HashSet<>(bridges);
        run(true);
        List<String> extra = new ArrayList<>();
        for (int id : bridges) if (!right.contains(id)) extra.add(segment(id));
        System.out.println("skipping the parent station instead of the arrival segment also reports: " + String.join(", ", extra));
    }
}
