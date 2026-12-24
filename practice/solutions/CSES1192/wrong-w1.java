// Wrong version w1 of CSES1192: A recursive flood fill (generated from the reference by tools/run-java.mjs)
import java.io.*;

public class Main {
    static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    static char[][] map;
    static int n, m;

    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        String[] size = in.readLine().trim().split(" ");
        n = Integer.parseInt(size[0]);
        m = Integer.parseInt(size[1]);
        map = new char[n][];
        for (int r = 0; r < n; r++) map[r] = in.readLine().toCharArray();
        int rooms = 0;
        for (int r = 0; r < n; r++)
            for (int c = 0; c < m; c++)
                if (map[r][c] == '.') { rooms++; fill(r, c); }
        System.out.println(rooms);
    }

    static void fill(int r, int c) {                       // one nested call per floor square
        map[r][c] = '#';
        for (int[] d : DIRS) {
            int nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < n && nc >= 0 && nc < m && map[nr][nc] == '.') fill(nr, nc);
        }
    }
}
