// Recursion.java · recursion depth on JDK 21: how deep a small method gets on the default stack,
// a tail-recursive method that still overflows after warming up, the same method on a thread with a
// 512 MB stack, and a flood fill over a 1000 x 1000 grid done recursively and with an ArrayDeque.
// Questions: java-deep-recursion, java-dfs-space.
// Run: java --source 21 Recursion.java            (lines starting with [varies] change between runs)
import java.util.*;

public class Recursion {
    static int depth;
    static void dive() { depth++; dive(); }

    // Tail-recursive: the recursive call is the last thing the method does.
    static long sumTail(long n, long acc) { return n == 0 ? acc : sumTail(n - 1, acc + n); }
    static long sumLoop(long n) { long acc = 0; while (n > 0) { acc += n; n--; } return acc; }

    static final int SIDE = 1000;
    static boolean[][] seen;
    static int fillRec(int r, int c) {
        if (r < 0 || c < 0 || r >= SIDE || c >= SIDE || seen[r][c]) return 0;
        seen[r][c] = true;
        return 1 + fillRec(r + 1, c) + fillRec(r - 1, c) + fillRec(r, c + 1) + fillRec(r, c - 1);
    }
    static int fillIter(int sr, int sc) {
        boolean[][] vis = new boolean[SIDE][SIDE];
        ArrayDeque<int[]> stack = new ArrayDeque<>();
        stack.push(new int[]{sr, sc});
        vis[sr][sc] = true;
        int count = 0, most = 0;
        int[] dr = {1, -1, 0, 0}, dc = {0, 0, 1, -1};
        while (!stack.isEmpty()) {
            int[] cell = stack.pop();
            count++;
            for (int k = 0; k < 4; k++) {
                int r = cell[0] + dr[k], c = cell[1] + dc[k];
                if (r >= 0 && c >= 0 && r < SIDE && c < SIDE && !vis[r][c]) { vis[r][c] = true; stack.push(new int[]{r, c}); }
            }
            most = Math.max(most, stack.size());
        }
        mostOnStack = most;
        return count;
    }
    static int mostOnStack;

    public static void main(String[] args) throws Exception {
        List<Integer> depths = new ArrayList<>();
        for (int i = 0; i < 5; i++) { depth = 0; try { dive(); } catch (StackOverflowError e) { depths.add(depth); } }
        System.out.println("default stack: dive() overflowed every time, between 5 000 and 200 000 frames: " + depths.stream().allMatch(d -> d > 5_000 && d < 200_000));
        System.out.println("[varies] frames reached by dive() in 5 tries: " + depths);

        for (int i = 0; i < 20_000; i++) sumTail(100, 0);       // warm up so the JIT compiles it
        String tail;
        try { tail = "returned " + sumTail(1_000_000, 0); } catch (StackOverflowError e) { tail = "StackOverflowError"; }
        System.out.println("sumTail(1 000 000, 0) on the default stack after warm-up: " + tail + "; sumLoop(1 000 000) = " + sumLoop(1_000_000));

        long[] result = new long[1];
        Thread big = new Thread(null, () -> result[0] = sumTail(1_000_000, 0), "big-stack", 512L << 20);
        big.start(); big.join();
        System.out.println("sumTail(1 000 000, 0) on a thread with a 512 MB stack: " + result[0]);

        seen = new boolean[SIDE][SIDE];
        String rec;
        try { rec = "filled " + fillRec(0, 0); } catch (StackOverflowError e) { rec = "StackOverflowError"; }
        System.out.println("recursive flood fill of an open 1000 x 1000 grid on the default stack: " + rec);
        int[] filled = new int[1];
        Thread t = new Thread(null, () -> { seen = new boolean[SIDE][SIDE]; filled[0] = fillRec(0, 0); }, "fill", 1L << 30);
        t.start(); t.join();
        System.out.println("the same fill on a thread with a 1 GB stack: filled " + filled[0]);
        System.out.println("iterative fill with an ArrayDeque: filled " + fillIter(0, 0) + ", at most " + mostOnStack + " cells waiting on the explicit stack");
    }
}
