import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;

// Lesson 18.3, try it: a multi-source BFS on a small map with two depots (S).
public class LayerPredict {
    public static void main(String[] args) {
        String[] map = {"S....", ".#.#.", "....S"};
        int rows = map.length, cols = map[0].length();
        int[][] dist = new int[rows][cols];
        for (int[] row : dist) Arrays.fill(row, -1);
        Deque<int[]> queue = new ArrayDeque<>();
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if (map[r].charAt(c) == 'S') { dist[r][c] = 0; queue.offer(new int[]{r, c}); }
        int[][] dirs = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};
        while (!queue.isEmpty()) {
            int[] cell = queue.poll();
            for (int[] d : dirs) {
                int nr = cell[0] + d[0], nc = cell[1] + d[1];
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || map[nr].charAt(nc) == '#' || dist[nr][nc] != -1) continue;
                dist[nr][nc] = dist[cell[0]][cell[1]] + 1;
                queue.offer(new int[]{nr, nc});
            }
        }
        int max = 0;
        for (int[] row : dist) for (int d : row) max = Math.max(max, d);
        System.out.println(Arrays.deepToString(dist) + ", largest " + max);
    }
}
