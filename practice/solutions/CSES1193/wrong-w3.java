// Wrong version w3 of CSES1193: A stack instead of a queue (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer size = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(size.nextToken()), m = Integer.parseInt(size.nextToken());
        char[][] map = new char[n][];
        int start = -1, end = -1;
        for (int r = 0; r < n; r++) {
            map[r] = in.readLine().toCharArray();
            for (int c = 0; c < m; c++) {
                if (map[r][c] == 'A') start = r * m + c;
                else if (map[r][c] == 'B') end = r * m + c;
            }
        }
        final int[] dr = {-1, 1, 0, 0}, dc = {0, 0, -1, 1};
        final char[] letter = {'U', 'D', 'L', 'R'};
        byte[] move = new byte[n * m];                    // the move that first reached each square; -1: not yet
        Arrays.fill(move, (byte) -1);
        int[] queue = new int[n * m];                     // squares as r * m + c
        int head = 0, tail = 0;
        queue[tail++] = start;
        move[start] = 4;                                  // A is reached, by no move at all
        // Invariant: the queue holds squares in order of their distance from A, each square is
        // queued at most once, and move[s] is the last step of a shortest route from A to s.
        while (head < tail && move[end] == -1) {
            int cell = queue[--tail], r = cell / m, c = cell % m;      // newest square first: depth-first
            for (int d = 0; d < 4; d++) {
                int nr = r + dr[d], nc = c + dc[d];
                if (nr < 0 || nr >= n || nc < 0 || nc >= m || map[nr][nc] == '#') continue;
                int next = nr * m + nc;
                if (move[next] != -1) continue;
                move[next] = (byte) d;                    // mark when queued, and remember the step
                queue[tail++] = next;
            }
        }
        if (move[end] == -1) {
            System.out.println("NO");
            return;
        }
        StringBuilder path = new StringBuilder();
        for (int cell = end; cell != start; ) {           // walk back from B: the last step comes first
            int d = move[cell];
            path.append(letter[d]);
            cell -= dr[d] * m + dc[d];
        }
        path.reverse();                                   // one O(L) reversal instead of L inserts at 0
        StringBuilder out = new StringBuilder();
        out.append("YES\n").append(path.length()).append('\n').append(path).append('\n');
        System.out.print(out);
    }
}
