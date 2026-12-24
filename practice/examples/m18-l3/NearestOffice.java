import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

// Lesson 18.3: breadth-first search from several sources at once. Two Rail Saathi stations have a
// ticket office; for every station, how many hops is the nearest office, which office is it, and
// what is the route? The search runs one layer at a time, so the layers can be printed.
// Run:  java --source 21 NearestOffice.java
public class NearestOffice {
    static final String[] NAME = {"Mumbai CSMT", "Dadar", "Thane", "Kalyan", "Karjat", "Lonavala", "Pune", "Panvel", "Vashi"};

    public static void main(String[] args) {
        int n = NAME.length;
        int[][] lines = {{0, 1}, {1, 2}, {2, 3}, {3, 4}, {4, 5}, {5, 6}, {2, 8}, {8, 7}, {7, 4}};
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] e : lines) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        int[] offices = {0, 6};

        int[] dist = new int[n], from = new int[n], office = new int[n];
        Arrays.fill(dist, -1);
        int[] queue = new int[n];
        int head = 0, tail = 0;
        for (int s : offices) {                  // every source starts in the queue at distance 0
            dist[s] = 0;
            from[s] = -1;
            office[s] = s;
            queue[tail++] = s;
        }
        // Invariant: at the start of each round, queue[head..tail) is exactly the layer `layer`.
        int layer = 0;
        while (head < tail) {
            int end = tail;                      // the cells offered from now on form the next layer
            StringBuilder names = new StringBuilder();
            for (; head < end; head++) {
                int u = queue[head];
                names.append(names.length() == 0 ? "" : ", ").append(NAME[u]);
                for (int v : adj.get(u)) {
                    if (dist[v] != -1) continue;
                    dist[v] = dist[u] + 1;       // mark at discovery: the first discovery is final
                    from[v] = u;
                    office[v] = office[u];
                    queue[tail++] = v;
                }
            }
            System.out.println("layer " + layer + ": " + names);
            layer++;
        }
        System.out.println("dist   = " + Arrays.toString(dist));
        StringBuilder nearest = new StringBuilder("nearest office:");
        for (int v = 0; v < n; v++) nearest.append(' ').append(NAME[v]).append('=').append(NAME[office[v]].split(" ")[0]).append(v + 1 < n ? "," : "");
        System.out.println(nearest);
        StringBuilder route = new StringBuilder(NAME[7]);
        for (int v = from[7]; v != -1; v = from[v]) route.append(" -> ").append(NAME[v]);
        System.out.println("route from Panvel: " + route);
    }
}
