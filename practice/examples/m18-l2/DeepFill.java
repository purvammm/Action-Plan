import java.util.Arrays;
import java.util.Random;

// Lesson 18.2: how deep a recursive flood fill goes on a large map, and the explicit stack that
// replaces it. The depth is a property of the algorithm, so these numbers are the same on every
// machine; how many calls fit on a thread's stack is not, which is why the main-thread attempt is
// reported only as success or StackOverflowError.
// Run:  java --source 21 DeepFill.java
public class DeepFill {
    static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};   // down, up, right, left
    static char[][] map;
    static int n, depth, deepest, filled;

    static void fill(int r, int c) {
        map[r][c] = '#';
        filled++;
        depth++;
        if (depth > deepest) deepest = depth;
        for (int[] d : DIRS) {
            int nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < n && nc >= 0 && nc < n && map[nr][nc] == 'T') fill(nr, nc);
        }
        depth--;
    }

    static void allTrack(int size) {
        n = size;
        map = new char[n][n];
        for (char[] row : map) Arrays.fill(row, 'T');
        depth = deepest = filled = 0;
    }

    static void onBigStack(Runnable work) throws InterruptedException {
        Thread t = new Thread(null, work, "deep", 1L << 30);           // asks for a 1 GB stack
        t.start();
        t.join();
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("deepest recursion on all-track maps (thread with a 1 GB stack):");
        for (int size : new int[]{10, 100, 1000}) {
            onBigStack(() -> { allTrack(size); fill(0, 0); });
            System.out.println("  " + size + " x " + size + ": " + deepest + " nested calls");
        }

        // A random map: each square is track with probability 60 %.
        int[] biggest = new int[2];
        onBigStack(() -> {
            n = 1000;
            map = new char[n][n];
            Random rnd = new Random(18);
            for (char[] row : map) for (int c = 0; c < n; c++) row[c] = rnd.nextInt(100) < 60 ? 'T' : '.';
            for (int r = 0; r < n; r++)
                for (int c = 0; c < n; c++)
                    if (map[r][c] == 'T') {
                        depth = deepest = filled = 0;
                        fill(r, c);
                        if (filled > biggest[0]) { biggest[0] = filled; biggest[1] = deepest; }
                    }
        });
        System.out.println("random 1000 x 1000 map, 60% track: biggest section " + biggest[0] + " squares, recursion " + biggest[1] + " deep");

        allTrack(1000);
        try {
            fill(0, 0);
            System.out.println("main thread, 1000 x 1000: finished");
        } catch (StackOverflowError e) {
            System.out.println("main thread, 1000 x 1000: StackOverflowError");
        }

        // Explicit stack, marking when a square is pushed: each square enters the stack once.
        allTrack(1000);
        int[] stack = new int[n * n];
        int top = 0, most = 0;
        map[0][0] = '#';
        stack[top++] = 0;
        while (top > 0) {
            int cell = stack[--top], r = cell / n, c = cell % n;
            filled++;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr >= 0 && nr < n && nc >= 0 && nc < n && map[nr][nc] == 'T') {
                    map[nr][nc] = '#';
                    stack[top++] = nr * n + nc;
                }
            }
            most = Math.max(most, top);
        }
        System.out.println("explicit int[] stack, 1000 x 1000: " + filled + " squares, at most " + most + " waiting");
    }
}
