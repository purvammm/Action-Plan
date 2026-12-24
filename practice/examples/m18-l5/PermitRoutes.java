import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.List;

// Lesson 18.5: BFS over states. The line Burdwan - Durgapur may be used only with a permit, and the
// permit is issued at Naihati. "Where am I?" is not enough to describe a situation: the state is
// (station, holding the permit). A visited mark per station blocks the second, better visit to
// Bandel and Burdwan with the permit; a visited mark per state does not.
// Run:  java --source 21 PermitRoutes.java
public class PermitRoutes {
    static final String[] NAME = {"Howrah", "Bandel", "Burdwan", "Naihati", "Durgapur"};
    static final int PERMIT_OFFICE = 3, START = 0, GOAL = 4;
    static final int[][] LINES = {{0, 1}, {1, 2}, {1, 3}, {2, 4}};
    static final int[] RESTRICTED = {2, 4};                    // needs the permit
    static List<List<Integer>> adj = new ArrayList<>();

    static boolean restricted(int u, int v) {
        return (u == RESTRICTED[0] && v == RESTRICTED[1]) || (u == RESTRICTED[1] && v == RESTRICTED[0]);
    }

    // Visited per station: the permit is carried along, but it is not part of the mark.
    static int byStation() {
        int n = NAME.length;
        int[] dist = new int[n];
        java.util.Arrays.fill(dist, -1);
        boolean[] permit = new boolean[n];
        Deque<Integer> queue = new ArrayDeque<>();
        dist[START] = 0;
        queue.offer(START);
        while (!queue.isEmpty()) {
            int u = queue.poll();
            for (int v : adj.get(u)) {
                if (restricted(u, v) && !permit[u]) continue;
                if (dist[v] != -1) continue;                    // Bandel was seen without the permit
                dist[v] = dist[u] + 1;
                permit[v] = permit[u] || v == PERMIT_OFFICE;
                queue.offer(v);
            }
        }
        return dist[GOAL];
    }

    // Visited per state: id = station + n * permit, so each station exists twice.
    static List<String> byState(int[] explored) {
        int n = NAME.length;
        int[] dist = new int[2 * n], from = new int[2 * n];
        java.util.Arrays.fill(dist, -1);
        Deque<Integer> queue = new ArrayDeque<>();
        dist[START] = 0;
        from[START] = -1;
        queue.offer(START);
        while (!queue.isEmpty()) {
            int s = queue.poll(), u = s % n, has = s / n;
            explored[0]++;
            if (u == GOAL) break;
            for (int v : adj.get(u)) {
                if (restricted(u, v) && has == 0) continue;
                int next = v + n * (has == 1 || v == PERMIT_OFFICE ? 1 : 0);
                if (dist[next] != -1) continue;                 // mark the state, not the station
                dist[next] = dist[s] + 1;
                from[next] = s;
                queue.offer(next);
            }
        }
        int end = dist[GOAL + n] != -1 ? GOAL + n : GOAL;
        List<String> route = new ArrayList<>();
        for (int s = end; s != -1; s = from[s]) route.add(NAME[s % n] + (s >= n ? "+" : ""));
        Collections.reverse(route);
        return route;
    }

    public static void main(String[] args) {
        for (int v = 0; v < NAME.length; v++) adj.add(new ArrayList<>());
        for (int[] e : LINES) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        System.out.println("visited per station: Durgapur dist = " + byStation());
        int[] explored = new int[1];
        List<String> route = byState(explored);
        System.out.println("visited per state:   " + (route.size() - 1) + " trains, " + String.join(" -> ", route));
        System.out.println("(+ = holding the permit; " + explored[0] + " of " + 2 * NAME.length + " states polled)");
    }
}
