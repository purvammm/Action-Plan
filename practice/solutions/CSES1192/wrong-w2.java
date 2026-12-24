// Wrong version w2 of CSES1192: Reading the height and width the wrong way round (generated from the reference by tools/run-java.mjs)
import java.io.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        String[] size = in.readLine().trim().split(" ");
        int m = Integer.parseInt(size[0]), n = Integer.parseInt(size[1]);   // width first: a mix-up
        char[][] map = new char[n][];
        for (int r = 0; r < n; r++) map[r] = in.readLine().toCharArray();
        int[] stack = new int[n * m];                    // cells as r * m + c: no objects, no recursion
        int rooms = 0;
        for (int r = 0; r < n; r++) {
            for (int c = 0; c < m; c++) {
                if (map[r][c] != '.') continue;          // wall, or floor of a room already counted
                rooms++;                                 // unvisited floor: a new room
                map[r][c] = '#';                         // mark when pushed
                int top = 0;
                stack[top++] = r * m + c;
                // Invariant: every cell on the stack is floor of the current room and is already
                // marked, so each cell is pushed at most once and the stack never overflows.
                while (top > 0) {
                    int cell = stack[--top], cr = cell / m, cc = cell % m;
                    if (cr > 0 && map[cr - 1][cc] == '.') { map[cr - 1][cc] = '#'; stack[top++] = cell - m; }
                    if (cr + 1 < n && map[cr + 1][cc] == '.') { map[cr + 1][cc] = '#'; stack[top++] = cell + m; }
                    if (cc > 0 && map[cr][cc - 1] == '.') { map[cr][cc - 1] = '#'; stack[top++] = cell - 1; }
                    if (cc + 1 < m && map[cr][cc + 1] == '.') { map[cr][cc + 1] = '#'; stack[top++] = cell + 1; }
                }
            }
        }
        System.out.println(rooms);
    }
}
