// Lesson 18.4, try it: how many open squares (.) can nobody reach from outside the map?
// Boundary-first: seed with every open border square, search, count what is never reached.
public class EnclosedPredict {
    static final int[][] DIRS = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};

    public static void main(String[] args) {
        String[] map = {"##.###", "#..#.#", "#.##.#", "#.#..#", "######"};
        int rows = map.length, cols = map[0].length();
        boolean[] seen = new boolean[rows * cols];
        int[] queue = new int[rows * cols];
        int head = 0, tail = 0;
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if ((r == 0 || r == rows - 1 || c == 0 || c == cols - 1) && map[r].charAt(c) == '.') {
                    seen[r * cols + c] = true;
                    queue[tail++] = r * cols + c;
                }
        while (head < tail) {
            int cell = queue[head++], r = cell / cols, c = cell % cols;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || map[nr].charAt(nc) != '.') continue;
                if (!seen[nr * cols + nc]) { seen[nr * cols + nc] = true; queue[tail++] = nr * cols + nc; }
            }
        }
        int enclosed = 0;
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if (map[r].charAt(c) == '.' && !seen[r * cols + c]) enclosed++;
        System.out.println("enclosed: " + enclosed);
    }
}
