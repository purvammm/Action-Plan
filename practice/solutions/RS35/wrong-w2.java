// Wrong version w2 of RS35: One set of keys for the whole search (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int r = Integer.parseInt(st.nextToken()), c = Integer.parseInt(st.nextToken());
        char[][] grid = new char[r][];
        int start = -1, target = -1;
        for (int i = 0; i < r; i++) {
            grid[i] = in.readLine().trim().toCharArray();
            for (int j = 0; j < c; j++) {
                if (grid[i][j] == 'S') start = i * c + j;
                else if (grid[i][j] == 'T') target = i * c + j;
            }
        }
        boolean[] seen = new boolean[r * c];
        ArrayDeque<int[]> queue = new ArrayDeque<>();                   // {cell, moves}
        int keys = 0;                                                    // every key found by any route
        seen[start] = true;
        queue.add(new int[]{start, 0});
        int[] dr = {-1, 1, 0, 0}, dc = {0, 0, -1, 1};
        while (!queue.isEmpty()) {
            int[] s = queue.poll();
            if (s[0] == target) { System.out.println(s[1]); return; }
            int i = s[0] / c, j = s[0] % c;
            for (int d = 0; d < 4; d++) {
                int ni = i + dr[d], nj = j + dc[d];
                if (ni < 0 || ni >= r || nj < 0 || nj >= c) continue;
                char ch = grid[ni][nj];
                if (ch == '#') continue;
                if (ch >= 'A' && ch <= 'F' && (keys & (1 << (ch - 'A'))) == 0) continue;
                if (ch >= 'a' && ch <= 'f') keys |= 1 << (ch - 'a');      // shared by every route in the queue
                int cell = ni * c + nj;
                if (!seen[cell]) { seen[cell] = true; queue.add(new int[]{cell, s[1] + 1}); }
            }
        }
        System.out.println(-1);
    }
}
