import java.io.*;
import java.util.*;

// Relaxes every state (cell, keys held) again and again until nothing improves, as Bellman-Ford
// does, so it relies on no queue order at all. Fine for the small hidden grids.
public class Brute {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int r = Integer.parseInt(st.nextToken()), c = Integer.parseInt(st.nextToken());
        char[][] g = new char[r][];
        int si = 0, sj = 0, ti = 0, tj = 0;
        for (int i = 0; i < r; i++) {
            g[i] = in.readLine().trim().toCharArray();
            for (int j = 0; j < c; j++) {
                if (g[i][j] == 'S') { si = i; sj = j; }
                if (g[i][j] == 'T') { ti = i; tj = j; }
            }
        }
        long inf = Long.MAX_VALUE / 4;
        long[][][] dist = new long[r][c][64];
        for (long[][] a : dist) for (long[] b : a) Arrays.fill(b, inf);
        dist[si][sj][0] = 0;
        int[][] moves = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};
        boolean changed = true;
        while (changed) {
            changed = false;
            for (int i = 0; i < r; i++)
                for (int j = 0; j < c; j++)
                    for (int keys = 0; keys < 64; keys++) {
                        if (dist[i][j][keys] == inf) continue;
                        for (int[] m : moves) {
                            int ni = i + m[0], nj = j + m[1];
                            if (ni < 0 || nj < 0 || ni >= r || nj >= c) continue;
                            char ch = g[ni][nj];
                            if (ch == '#') continue;
                            if (Character.isUpperCase(ch) && ch != 'S' && ch != 'T' && (keys >> (ch - 'A') & 1) == 0) continue;
                            int nk = Character.isLowerCase(ch) ? keys | 1 << (ch - 'a') : keys;
                            if (dist[i][j][keys] + 1 < dist[ni][nj][nk]) { dist[ni][nj][nk] = dist[i][j][keys] + 1; changed = true; }
                        }
                    }
        }
        long best = inf;
        for (int keys = 0; keys < 64; keys++) best = Math.min(best, dist[ti][tj][keys]);
        System.out.println(best == inf ? -1 : best);
    }
}
