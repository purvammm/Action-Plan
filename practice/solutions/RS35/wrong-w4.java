// Wrong version w4 of RS35: Visited states as strings in a HashSet (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int r = Integer.parseInt(st.nextToken()), c = Integer.parseInt(st.nextToken());
        char[][] grid = new char[r][];
        int si = 0, sj = 0;
        for (int i = 0; i < r; i++) {
            grid[i] = in.readLine().trim().toCharArray();
            for (int j = 0; j < c; j++) if (grid[i][j] == 'S') { si = i; sj = j; }
        }
        Set<String> seen = new HashSet<>();                              // a new String for every state
        ArrayDeque<int[]> queue = new ArrayDeque<>();                   // {row, col, keys, moves}
        seen.add(si + "," + sj + ",0");
        queue.add(new int[]{si, sj, 0, 0});
        int[] dr = {-1, 1, 0, 0}, dc = {0, 0, -1, 1};
        while (!queue.isEmpty()) {
            int[] s = queue.poll();
            if (grid[s[0]][s[1]] == 'T') { System.out.println(s[3]); return; }
            for (int d = 0; d < 4; d++) {
                int ni = s[0] + dr[d], nj = s[1] + dc[d];
                if (ni < 0 || ni >= r || nj < 0 || nj >= c) continue;
                char ch = grid[ni][nj];
                if (ch == '#') continue;
                if (ch >= 'A' && ch <= 'F' && (s[2] & (1 << (ch - 'A'))) == 0) continue;
                int nkeys = (ch >= 'a' && ch <= 'f') ? s[2] | (1 << (ch - 'a')) : s[2];
                if (seen.add(ni + "," + nj + "," + nkeys)) queue.add(new int[]{ni, nj, nkeys, s[3] + 1});
            }
        }
        System.out.println(-1);
    }
}
