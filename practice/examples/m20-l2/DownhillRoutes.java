import java.util.*;

/**
 * Lesson 20.2 · a DAG hidden in a grid. On a hill section, a maintenance trolley can roll from a
 * cell to an up, down, left or right neighbour only if the neighbour is strictly lower. Heights
 * strictly fall along every move, so no route can return to a cell: the moves form a DAG.
 * Sorting the cells from high to low is a topological order, so counting the routes from the
 * summit (0, 0) is one DP pass in that order; a memoised DFS gives the same counts.
 */
public class DownhillRoutes {
    static final int[][] H = {
        {9, 8, 3, 2},
        {6, 7, 4, 1},
        {5, 5, 6, 0}
    };
    static final int[] DR = {-1, 1, 0, 0}, DC = {0, 0, -1, 1};
    static final int R = H.length, C = H[0].length;

    public static void main(String[] args) {
        // Sort the cells by height, highest first: every move goes from an earlier cell to a later one.
        List<int[]> cells = new ArrayList<>();
        for (int r = 0; r < R; r++) for (int c = 0; c < C; c++) cells.add(new int[]{r, c});
        cells.sort(Comparator.comparingInt((int[] p) -> H[p[0]][p[1]]).reversed());

        // ways[r][c] = the number of downhill routes from (0, 0) to (r, c).
        // Invariant: when a cell is reached in sorted order, every higher neighbour has already pushed into it.
        long[][] ways = new long[R][C];
        ways[0][0] = 1;
        for (int[] p : cells) {
            int r = p[0], c = p[1];
            for (int d = 0; d < 4; d++) {
                int nr = r + DR[d], nc = c + DC[d];
                if (nr >= 0 && nr < R && nc >= 0 && nc < C && H[nr][nc] < H[r][c]) ways[nr][nc] += ways[r][c];
            }
        }
        System.out.println("routes from the summit to each cell:");
        for (long[] row : ways) System.out.println(Arrays.toString(row));
        System.out.println("routes to the yard at (2, 3): " + ways[2][3]);

        // The same numbers by memoised DFS, pulling from higher neighbours instead of pushing.
        long[][] memo = new long[R][C];
        for (long[] row : memo) Arrays.fill(row, -1);
        boolean same = true;
        for (int r = 0; r < R; r++) for (int c = 0; c < C; c++) same &= routesTo(r, c, memo) == ways[r][c];
        System.out.println("memoised DFS agrees on all " + R * C + " cells: " + same);
    }

    // routesTo(r, c) = the number of downhill routes from (0, 0) to (r, c), from its higher neighbours.
    static long routesTo(int r, int c, long[][] memo) {
        if (memo[r][c] >= 0) return memo[r][c];
        long total = (r == 0 && c == 0) ? 1 : 0;
        for (int d = 0; d < 4; d++) {
            int pr = r + DR[d], pc = c + DC[d];
            if (pr >= 0 && pr < R && pc >= 0 && pc < C && H[pr][pc] > H[r][c]) total += routesTo(pr, pc, memo);
        }
        return memo[r][c] = total;
    }
}
