import java.util.Arrays;

// Module 18 lab: how deep does a recursive flood fill go on a large map, and what does it cost?
// It fills an n x n map that is all floor, the worst case for Counting Rooms (CSES 1192), four ways:
//   1. recursively on the main thread, with whatever stack the JVM gave it (1 MB by default);
//   2. recursively on a new thread that asks for a 512 MB stack (the first deep run in this JVM);
//   3. the same again (the JIT has now seen the recursion return);
//   4. with an explicit int[] stack, as in the reference solution.
// The depths of run 1 and all the times differ between runs and machines; compare them on yours.
// Run:  java --source 21 GridDepth.java          (n = 1000)
//       java --source 21 GridDepth.java 150      (a smaller map)
//       java -Xss64m --source 21 GridDepth.java  (a 64 MB main thread, as the course runner uses)
public class GridDepth {
    static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};   // down, up, right, left
    static char[][] map;
    static int n, depth, deepest;

    static void newMap() {
        map = new char[n][n];
        for (char[] row : map) Arrays.fill(row, '.');
        depth = 0;
        deepest = 0;
    }

    // The fill of the wrong version CSES1192#w1, plus a depth counter.
    static void fill(int r, int c) {
        map[r][c] = '#';
        depth++;
        if (depth > deepest) deepest = depth;
        for (int[] d : DIRS) {
            int nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < n && nc >= 0 && nc < n && map[nr][nc] == '.') fill(nr, nc);
        }
        depth--;
    }

    static String recursive() {
        newMap();
        long t0 = System.nanoTime();
        try {
            fill(0, 0);
            return "done, depth " + deepest + ", " + ms(t0) + " ms";
        } catch (StackOverflowError e) {
            return "StackOverflowError at depth " + deepest;
        }
    }

    static String onBigThread() throws InterruptedException {
        String[] result = new String[1];
        Thread t = new Thread(null, () -> result[0] = recursive(), "deep", 512L << 20);
        t.start();
        t.join();
        return result[0];
    }

    // Invariant: every square on the stack is floor that is already marked, so each is pushed once.
    static String explicitStack() {
        newMap();
        long t0 = System.nanoTime();
        int[] stack = new int[n * n];
        int top = 0, filled = 0;
        map[0][0] = '#';
        stack[top++] = 0;
        while (top > 0) {
            int cell = stack[--top], r = cell / n, c = cell % n;
            filled++;
            for (int[] d : DIRS) {
                int nr = r + d[0], nc = c + d[1];
                if (nr >= 0 && nr < n && nc >= 0 && nc < n && map[nr][nc] == '.') {
                    map[nr][nc] = '#';
                    stack[top++] = nr * n + nc;
                }
            }
        }
        return "done, " + filled + " squares, " + ms(t0) + " ms";
    }

    static long ms(long t0) { return (System.nanoTime() - t0) / 1_000_000; }

    public static void main(String[] args) throws InterruptedException {
        n = args.length > 0 ? Integer.parseInt(args[0]) : 1000;
        System.out.println("Java " + System.getProperty("java.version") + ", recursive flood fill of an all-floor "
                + n + " x " + n + " map (depth up to " + (long) n * n + ")");
        System.out.println("  1. main thread:                 " + recursive());
        System.out.println("  2. 512 MB thread, first run:    " + onBigThread());
        System.out.println("  3. 512 MB thread, second run:   " + onBigThread());
        System.out.println("  4. explicit int[] stack:        " + explicitStack());
    }
}
