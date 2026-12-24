import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

// Lesson 18.3 template: breadth-first search for fewest steps, from one source or from many.
// Invariant: the queue holds vertices in nondecreasing distance, at most two neighbouring layers,
// and dist[v] is final the moment v is discovered, because v is first discovered along a shortest path.
class BreadthFirst {
    // Single source (pass one id) or many sources (pass them all): dist[v] = edges to the nearest
    // source, -1 if unreachable. parent[v] = the vertex that discovered v (-1 for sources).
    static int[] bfs(List<List<Integer>> adj, int[] sources, int[] parent) {
        int n = adj.size();
        int[] dist = new int[n], queue = new int[n];
        Arrays.fill(dist, -1);
        Arrays.fill(parent, -1);
        int head = 0, tail = 0;
        for (int s : sources) {
            if (dist[s] == 0) continue;                    // a source listed twice
            dist[s] = 0;
            queue[tail++] = s;
        }
        while (head < tail) {
            int u = queue[head++];
            for (int v : adj.get(u)) {
                if (dist[v] != -1) continue;
                dist[v] = dist[u] + 1;                     // mark at discovery, never at the poll
                parent[v] = u;
                queue[tail++] = v;
            }
        }
        return dist;
    }

    // The route from the source that reached target, following parents back and reversing once.
    static List<Integer> route(int[] parent, int target) {
        List<Integer> path = new ArrayList<>();
        for (int v = target; v != -1; v = parent[v]) path.add(v);
        Collections.reverse(path);
        return path;
    }

    // Layer by layer: each round handles exactly the vertices of one distance. Returns the number of
    // rounds that discovered something, which is the largest distance ("minutes", "hours").
    static int rounds(List<List<Integer>> adj, int[] sources) {
        int n = adj.size();
        boolean[] seen = new boolean[n];
        int[] queue = new int[n];
        int head = 0, tail = 0, rounds = 0;
        for (int s : sources) if (!seen[s]) { seen[s] = true; queue[tail++] = s; }
        while (head < tail) {
            int end = tail;                                // queue[head..end) is the current layer
            for (; head < end; head++)
                for (int v : adj.get(queue[head])) if (!seen[v]) { seen[v] = true; queue[tail++] = v; }
            if (tail > end) rounds++;                      // count a round only if it reached someone
        }
        return rounds;
    }

    // Grid BFS over cell ids r * cols + c, from every source cell at once. Pass FOUR or EIGHT.
    static final int[][] FOUR = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};
    static final int[][] EIGHT = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}, {-1, -1}, {-1, 1}, {1, -1}, {1, 1}};

    static int[] gridBfs(char[][] grid, List<Integer> sources, int[][] dirs, char wall) {
        int rows = grid.length, cols = grid[0].length;
        int[] dist = new int[rows * cols], queue = new int[rows * cols];
        Arrays.fill(dist, -1);
        int head = 0, tail = 0;
        for (int s : sources) if (dist[s] == -1) { dist[s] = 0; queue[tail++] = s; }
        while (head < tail) {
            int cell = queue[head++], r = cell / cols, c = cell % cols;
            for (int[] d : dirs) {
                int nr = r + d[0], nc = c + d[1];
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] == wall) continue;
                int next = nr * cols + nc;
                if (dist[next] == -1) { dist[next] = dist[cell] + 1; queue[tail++] = next; }
            }
        }
        return dist;
    }
}
