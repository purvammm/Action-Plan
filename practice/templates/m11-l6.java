import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

// Lesson 11.6 · Queues and processing order. Choose the container from the order the problem needs:
// the newest first (stack), the oldest first (queue), either end (deque), the best by a key
// (PriorityQueue). The loop "take one out, handle it, put the new ones in" stays the same.
class ProcessingOrder {

    // Breadth-first search: fewest edges from source to every vertex (-1 if unreachable).
    // Invariant: the queue holds vertices in nondecreasing distance, at most two consecutive layers;
    // a vertex gets its distance when it is first discovered, and that value is final.
    static int[] bfs(List<List<Integer>> adj, int source) {
        int n = adj.size();
        int[] dist = new int[n];
        Arrays.fill(dist, -1);
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        dist[source] = 0;                                   // mark when discovered, not when polled
        queue.offer(source);
        while (!queue.isEmpty()) {
            int u = queue.poll();
            for (int v : adj.get(u)) {
                if (dist[v] == -1) {
                    dist[v] = dist[u] + 1;
                    queue.offer(v);
                }
            }
        }
        return dist;
    }

    // Level by level (tree or graph): snapshot the queue's size at the start of each level.
    static List<List<Integer>> levels(List<List<Integer>> adj, int source) {
        List<List<Integer>> out = new ArrayList<>();
        boolean[] seen = new boolean[adj.size()];
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        seen[source] = true;
        queue.offer(source);
        while (!queue.isEmpty()) {
            int size = queue.size();                        // exactly this level's vertices
            List<Integer> level = new ArrayList<>();
            for (int k = 0; k < size; k++) {
                int u = queue.poll();
                level.add(u);
                for (int v : adj.get(u)) if (!seen[v]) { seen[v] = true; queue.offer(v); }
            }
            out.add(level);
        }
        return out;
    }

    // Multi-source BFS: every source starts in the queue at distance 0 (Rotting Oranges, 994).
    static int[] multiSourceBfs(List<List<Integer>> adj, int[] sources) {
        int[] dist = new int[adj.size()];
        Arrays.fill(dist, -1);
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        for (int s : sources) if (dist[s] == -1) { dist[s] = 0; queue.offer(s); }
        while (!queue.isEmpty()) {
            int u = queue.poll();
            for (int v : adj.get(u)) if (dist[v] == -1) { dist[v] = dist[u] + 1; queue.offer(v); }
        }
        return dist;
    }

    // 0-1 BFS (a preview of module 20): edges of weight 0 go to the front of a deque, weight 1 to
    // the back. adj.get(u) holds {v, w} with w in {0, 1}.
    static int[] zeroOneBfs(List<List<int[]>> adj, int source) {
        int[] dist = new int[adj.size()];
        Arrays.fill(dist, Integer.MAX_VALUE);
        ArrayDeque<Integer> deque = new ArrayDeque<>();
        dist[source] = 0;
        deque.offerFirst(source);
        while (!deque.isEmpty()) {
            int u = deque.pollFirst();
            for (int[] e : adj.get(u)) {
                int v = e[0], w = e[1];
                if (dist[u] + w < dist[v]) {
                    dist[v] = dist[u] + w;
                    if (w == 0) deque.offerFirst(v); else deque.offerLast(v);
                }
            }
        }
        return dist;
    }

    // A time window: how many events in [t - window, t]? Times arrive in increasing order.
    // Invariant: the queue holds exactly the event times inside the window, oldest first.
    static final class RecentCounter {
        private final ArrayDeque<Long> times = new ArrayDeque<>();
        private final long window;

        RecentCounter(long window) {
            this.window = window;
        }

        int record(long t) {
            times.offer(t);
            while (times.peek() < t - window) times.poll();
            return times.size();
        }
    }
}
