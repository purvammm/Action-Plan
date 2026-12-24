// Mirror of the graph/grid-bfs engine (src/app/widgets/graph.js): multi-source BFS on a grid
// (LeetCode 994 style). Every 'S' cell starts in the queue at distance 0, so the layers grow
// from all sources at once; '#' is a wall. Neighbours are tried up, down, left, right. The
// queue is recorded front first as [row, column] pairs and dist as rows (-1 = not reached).
// Check: node tools/verify-widgets.mjs --only graph/grid-bfs
import java.util.*;

class GridBfs {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> gridBfs(in.strings("grid")));
    }

    // @code-start
    static int[][] gridBfs(String[] grid) {
        int rows = grid.length, cols = grid[0].length();
        int[][] dist = new int[rows][cols];
        Deque<int[]> queue = new ArrayDeque<>();
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                dist[r][c] = -1;
                if (grid[r].charAt(c) == 'S') {
                    dist[r][c] = 0;
                    queue.offer(new int[]{r, c});
                }
            }
        }
        Steps.before("Put every source in the queue", "queue", queue, "dist", dist); // @step
        int[][] dirs = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};
        while (!queue.isEmpty()) {
            int[] cell = queue.poll();
            int r = cell[0], c = cell[1];
            Steps.after("Take the next cell from the queue", "r", r, "c", c, "queue", queue, "dist", dist); // @step
            for (int[] d : dirs) {
                int nr = r + d[0], nc = c + d[1];
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {
                    continue;
                }
                if (grid[nr].charAt(nc) == '#' || dist[nr][nc] != -1) {
                    continue;
                }
                dist[nr][nc] = dist[r][c] + 1;
                queue.offer(new int[]{nr, nc});
                Steps.after("Discover an open neighbour", "r", r, "c", c, "nr", nr, "nc", nc, "queue", queue, "dist", dist); // @step
            }
        }
        Steps.before("Return the distances", "dist", dist); // @step
        return dist;
    }
    // @code-end
}
