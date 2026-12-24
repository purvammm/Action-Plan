// Lesson 18.2, fix the bug: an iterative flood fill that marks a cell when it is popped counts
// some cells twice, because a cell can be pushed again while it waits on the stack.
public class AreaBug {
    static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};

    static int area(String[] rows, boolean markWhenPushed) {
        int n = rows.length, m = rows[0].length();
        char[][] g = new char[n][];
        for (int r = 0; r < n; r++) g[r] = rows[r].toCharArray();
        int[] stack = new int[4 * n * m];
        int top = 0, area = 0;
        if (markWhenPushed) g[0][0] = '0';
        stack[top++] = 0;
        while (top > 0) {
            int cell = stack[--top], r = cell / m, c = cell % m;
            if (!markWhenPushed) g[r][c] = '0';                  // buggy: marked only when popped
            area++;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr >= 0 && nr < n && nc >= 0 && nc < m && g[nr][nc] == '1') {
                    if (markWhenPushed) g[nr][nc] = '0';
                    stack[top++] = nr * m + nc;
                }
            }
        }
        return area;
    }

    public static void main(String[] args) {
        String[] island = {"11", "11"};
        System.out.println("buggy: " + area(island, false) + ", fixed: " + area(island, true));
    }
}
