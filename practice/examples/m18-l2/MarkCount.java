// Lesson 18.2: how many pushes an iterative DFS makes on an all-land k x k grid, by when it marks.
//   at push:            mark a cell when it is pushed (each cell is pushed once)
//   at pop, with skip:  push any unmarked neighbour, skip a popped cell that is already marked
//   at pop, no skip:    the bug of AreaBug.java: a duplicate is processed (and counted) again
public class MarkCount {
    static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};

    static long[] run(int k, int mode) {
        boolean[] seen = new boolean[k * k];
        int[] stack = new int[4 * k * k + 1];
        int top = 0;
        long pushes = 1, processed = 0;
        if (mode == 0) seen[0] = true;
        stack[top++] = 0;
        while (top > 0) {
            int cell = stack[--top], r = cell / k, c = cell % k;
            if (mode == 1 && seen[cell]) continue;
            if (mode != 0) seen[cell] = true;
            processed++;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1], next = nr * k + nc;
                if (nr >= 0 && nr < k && nc >= 0 && nc < k && !seen[next]) {
                    if (mode == 0) seen[next] = true;
                    stack[top++] = next;
                    pushes++;
                }
            }
        }
        return new long[]{pushes, processed};
    }

    public static void main(String[] args) {
        for (int k : new int[]{4, 30, 300}) {
            long[] a = run(k, 0), b = run(k, 1), c = run(k, 2);
            System.out.printf("%d x %d (%d cells): at push %d pushes; at pop with skip %d pushes; at pop, no skip %d cells counted%n",
                    k, k, k * k, a[0], b[0], c[1]);
        }
    }
}
