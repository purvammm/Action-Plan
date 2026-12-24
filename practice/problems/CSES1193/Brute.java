import java.io.*;
import java.util.*;

// A different construction for the hidden tests: a breadth-first search from B gives every
// square's distance to B; then walk from A, always to a neighbour one step closer, trying the
// moves in the order R, L, D, U. The path it prints is usually not the reference's, which also
// exercises the checker.
public class Brute {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken());
        char[][] map = new char[n][];
        int ar = 0, ac = 0, br = 0, bc = 0;
        for (int r = 0; r < n; r++) {
            map[r] = in.readLine().toCharArray();
            for (int c = 0; c < m; c++) {
                if (map[r][c] == 'A') { ar = r; ac = c; }
                if (map[r][c] == 'B') { br = r; bc = c; }
            }
        }
        int[][] dist = new int[n][m];
        for (int[] row : dist) Arrays.fill(row, -1);
        int[] dr = {0, 0, 1, -1}, dc = {1, -1, 0, 0};
        char[] letter = {'R', 'L', 'D', 'U'};
        ArrayDeque<int[]> queue = new ArrayDeque<>();
        dist[br][bc] = 0;
        queue.add(new int[]{br, bc});
        while (!queue.isEmpty()) {
            int[] cur = queue.poll();
            for (int d = 0; d < 4; d++) {
                int nr = cur[0] + dr[d], nc = cur[1] + dc[d];
                if (nr < 0 || nr >= n || nc < 0 || nc >= m || map[nr][nc] == '#' || dist[nr][nc] != -1) continue;
                dist[nr][nc] = dist[cur[0]][cur[1]] + 1;
                queue.add(new int[]{nr, nc});
            }
        }
        if (dist[ar][ac] == -1) { System.out.println("NO"); return; }
        StringBuilder path = new StringBuilder();
        int r = ar, c = ac;
        while (dist[r][c] > 0) {
            for (int d = 0; d < 4; d++) {
                int nr = r + dr[d], nc = c + dc[d];
                if (nr >= 0 && nr < n && nc >= 0 && nc < m && dist[nr][nc] == dist[r][c] - 1) { path.append(letter[d]); r = nr; c = nc; break; }
            }
        }
        System.out.print("YES\n" + path.length() + "\n" + path + "\n");
    }
}
