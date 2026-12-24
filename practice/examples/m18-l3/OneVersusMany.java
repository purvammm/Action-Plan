import java.util.Arrays;
import java.util.Random;

// Lesson 18.3: distances to the nearest of many sources, with one multi-source BFS or with one BFS
// per source. Both give the same distances; the work differs by a factor of the number of sources.
// Cells are ids r * cols + c, the queue is an int[] with head and tail pointers.
// Run:  java --source 21 OneVersusMany.java
public class OneVersusMany {
    static final int[][] DIRS = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};
    static long polls;

    static int[] bfs(char[][] map, int[] sources) {
        int rows = map.length, cols = map[0].length;
        int[] dist = new int[rows * cols], queue = new int[rows * cols];
        Arrays.fill(dist, -1);
        int head = 0, tail = 0;
        for (int s : sources) { dist[s] = 0; queue[tail++] = s; }
        while (head < tail) {
            int cell = queue[head++], r = cell / cols, c = cell % cols;
            polls++;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || map[nr][nc] == '#') continue;
                int next = nr * cols + nc;
                if (dist[next] == -1) { dist[next] = dist[cell] + 1; queue[tail++] = next; }
            }
        }
        return dist;
    }

    public static void main(String[] args) {
        String[] small = {
                "S..#....",
                ".#...#..",
                "...#..S.",
                ".##.....",
                "....#..S"};
        char[][] map = new char[small.length][];
        for (int r = 0; r < small.length; r++) map[r] = small[r].toCharArray();
        int cols = map[0].length;
        int[] depots = {0, 2 * cols + 6, 4 * cols + 7};
        int[] dist = bfs(map, depots);
        int max = 0;
        for (int r = 0; r < map.length; r++) {
            StringBuilder sb = new StringBuilder("  ");
            for (int c = 0; c < cols; c++) {
                int d = dist[r * cols + c];
                sb.append(map[r][c] == '#' ? '#' : (char) ('0' + d));
                max = Math.max(max, d);
            }
            System.out.println(sb);
        }
        System.out.println("farthest open square: " + max + " steps from its nearest depot");

        // A 300 x 300 yard, 20 % of the squares blocked, 50 depots.
        int size = 300;
        Random rnd = new Random(18);
        char[][] yard = new char[size][size];
        for (char[] row : yard) for (int c = 0; c < size; c++) row[c] = rnd.nextInt(100) < 20 ? '#' : '.';
        int[] many = new int[50];
        for (int i = 0; i < many.length; i++) {
            int cell;
            do cell = rnd.nextInt(size * size); while (yard[cell / size][cell % size] == '#');
            many[i] = cell;
        }
        polls = 0;
        int[] together = bfs(yard, many);
        long multiPolls = polls;
        polls = 0;
        int[] best = new int[size * size];
        Arrays.fill(best, -1);
        for (int s : many) {
            int[] one = bfs(yard, new int[]{s});
            for (int i = 0; i < best.length; i++)
                if (one[i] != -1 && (best[i] == -1 || one[i] < best[i])) best[i] = one[i];
        }
        System.out.println("300 x 300 yard, 50 depots: multi-source BFS polled " + multiPolls + " squares, 50 separate searches polled " + polls);
        System.out.println("same distances: " + Arrays.equals(together, best));
    }
}
