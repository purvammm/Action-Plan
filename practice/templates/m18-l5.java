import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;
import java.util.Set;
import java.util.function.IntPredicate;

// Lesson 18.5 template: BFS over states. A state is a position plus the extra information that
// changes what you may do next (keys held, budget left, trains used). Mark states, not positions.
// Invariant: the queue holds states in nondecreasing number of moves; a state is marked when it is
// first discovered, so each state is queued once and its first distance is the fewest moves.
class StateSearch {
    interface Neighbours { void forEach(int state, java.util.function.IntConsumer visit); }

    // Generic BFS over states encoded as ints 0 .. states - 1. Returns the fewest moves to a goal
    // state, or -1. The neighbour function generates the moves of one state on demand.
    static int bfs(int states, int start, IntPredicate isGoal, Neighbours moves) {
        int[] dist = new int[states];
        Arrays.fill(dist, -1);
        Deque<Integer> queue = new ArrayDeque<>();
        dist[start] = 0;
        queue.offer(start);
        while (!queue.isEmpty()) {
            int s = queue.poll();
            if (isGoal.test(s)) return dist[s];
            moves.forEach(s, next -> {
                if (dist[next] == -1) {                                // mark at discovery
                    dist[next] = dist[s] + 1;
                    queue.offer(next);
                }
            });
        }
        return -1;
    }

    // Encoding (cell, mask) with K keys: the mask needs K bits, so multiply the cell by 2^K.
    static int encode(int cell, int mask, int keys) { return (cell << keys) | mask; }
    static int cellOf(int state, int keys) { return state >>> keys; }
    static int maskOf(int state, int keys) { return state & ((1 << keys) - 1); }

    // Keys and doors on a grid: '#' wall, 'a'..'f' keys, 'A'..'F' doors, '@' start. Fewest moves to
    // hold every key, or -1. States: rows * cols * 2^K.
    static final int[][] DIRS = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};

    static int allKeys(String[] grid) {
        int rows = grid.length, cols = grid[0].length(), keys = 0, start = 0;
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) {
                char ch = grid[r].charAt(c);
                if (ch >= 'a' && ch <= 'f') keys = Math.max(keys, ch - 'a' + 1);
                if (ch == '@') start = r * cols + c;
            }
        int full = (1 << keys) - 1, k = keys;
        boolean[] seen = new boolean[rows * cols << keys];
        Deque<int[]> queue = new ArrayDeque<>();                       // {cell, mask, moves}
        seen[encode(start, 0, k)] = true;
        queue.offer(new int[]{start, 0, 0});
        while (!queue.isEmpty()) {
            int[] s = queue.poll();
            if (s[1] == full) return s[2];
            for (int[] d : DIRS) {
                int r = s[0] / cols + d[0], c = s[0] % cols + d[1];
                if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
                char ch = grid[r].charAt(c);
                if (ch == '#') continue;
                int mask = s[1];
                if (ch >= 'A' && ch <= 'F' && (mask & (1 << (ch - 'A'))) == 0) continue;   // locked
                if (ch >= 'a' && ch <= 'f') mask |= 1 << (ch - 'a');                        // pick up
                int id = encode(r * cols + c, mask, k);
                if (seen[id]) continue;                                    // the mask is part of the mark
                seen[id] = true;
                queue.offer(new int[]{r * cols + c, mask, s[2] + 1});
            }
        }
        return -1;
    }

    // A budget that is better when larger (obstacle removals left, fuel): instead of marking every
    // (cell, budget) pair, keep the best budget seen per cell and skip arrivals that are not better.
    static int withBudget(int[][] grid, int budget) {
        int rows = grid.length, cols = grid[0].length;
        int[] best = new int[rows * cols];
        Arrays.fill(best, -1);
        Deque<int[]> queue = new ArrayDeque<>();                       // {cell, budget left, moves}
        best[0] = budget;
        queue.offer(new int[]{0, budget, 0});
        while (!queue.isEmpty()) {
            int[] s = queue.poll();
            if (s[0] == rows * cols - 1) return s[2];
            for (int[] d : DIRS) {
                int r = s[0] / cols + d[0], c = s[0] % cols + d[1];
                if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
                int left = s[1] - grid[r][c];                          // grid 1 = an obstacle to remove
                int id = r * cols + c;
                if (left < 0 || left <= best[id]) continue;            // dominated: arrived before with more
                best[id] = left;
                queue.offer(new int[]{id, left, s[2] + 1});
            }
        }
        return -1;
    }

    // "At most k edges" with costs: round r holds the cheapest cost with at most r edges, and each
    // round reads only the previous one (the copy), so it adds at most one edge.
    static long[] roundsWithLimit(int n, int[][] edges, int source, int maxEdges) {
        long[] cost = new long[n];
        Arrays.fill(cost, Long.MAX_VALUE);
        cost[source] = 0;
        for (int round = 1; round <= maxEdges; round++) {
            long[] next = cost.clone();
            for (int[] e : edges)
                if (cost[e[0]] != Long.MAX_VALUE && cost[e[0]] + e[2] < next[e[1]]) next[e[1]] = cost[e[0]] + e[2];
            cost = next;
        }
        return cost;
    }

    // Implicit neighbours of a word: every one-letter change that is an allowed word.
    static void wordNeighbours(String word, Set<String> allowed, List<String> out) {
        char[] w = word.toCharArray();
        for (int i = 0; i < w.length; i++) {
            char keep = w[i];
            for (char ch = 'a'; ch <= 'z'; ch++) {
                if (ch == keep) continue;
                w[i] = ch;
                String candidate = new String(w);
                if (allowed.contains(candidate)) out.add(candidate);
            }
            w[i] = keep;
        }
    }
}
