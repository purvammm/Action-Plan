// Wrong version w3 of RS35: Taking the key from the cell being left (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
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
        // A state is a cell together with the set of keys held (bit k for key 'a' + k): cell * 64 + keys.
        int[] dist = new int[r * c * 64];
        Arrays.fill(dist, -1);
        int[] queue = new int[r * c * 64];
        int head = 0, tail = 0;
        dist[start * 64] = 0;                                  // at the start, holding no keys
        queue[tail++] = start * 64;
        int[] dr = {-1, 1, 0, 0}, dc = {0, 0, -1, 1};
        // Invariant: states leave the queue in order of distance, and dist[s] is the fewest moves that
        // end on cell s / 64 holding exactly the keys s % 64, for every state that has been queued.
        while (head < tail) {
            int s = queue[head++];
            int cell = s / 64, keys = s % 64;
            if (cell == target) {
                System.out.println(dist[s]);
                return;
            }
            int i = cell / c, j = cell % c;
            for (int d = 0; d < 4; d++) {
                int ni = i + dr[d], nj = j + dc[d];
                if (ni < 0 || ni >= r || nj < 0 || nj >= c) continue;
                char ch = grid[ni][nj];
                if (ch == '#') continue;
                if (ch >= 'A' && ch <= 'F' && (keys & (1 << (ch - 'A'))) == 0) continue;   // locked signal
                char here = grid[i][j];
                int nkeys = (here >= 'a' && here <= 'f') ? keys | (1 << (here - 'a')) : keys;   // the key of the cell being left
                int ns = (ni * c + nj) * 64 + nkeys;
                if (dist[ns] == -1) {                          // first visit to this cell with these keys
                    dist[ns] = dist[s] + 1;
                    queue[tail++] = ns;
                }
            }
        }
        System.out.println(-1);
    }
}
