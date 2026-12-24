import java.util.*;

// Lesson 2.6 · a recursion one million calls deep: it overflows the default thread stack, runs on
// a thread created with a 512 MB stack, and needs no deep stack at all once rewritten as a loop.
public class DeepRecursion {
    // Station i of a one-line route connects to station i + 1; visit them all from station 0.
    static int[] nextStation;
    static long visited;

    static void visitRecursive(int station) {          // one stack frame per station
        visited++;
        if (nextStation[station] != -1) visitRecursive(nextStation[station]);
    }

    static long visitIterative(int start) {            // an explicit stack on the heap instead
        Deque<Integer> stack = new ArrayDeque<>();
        stack.push(start);
        long count = 0;
        while (!stack.isEmpty()) {
            int station = stack.pop();
            count++;
            if (nextStation[station] != -1) stack.push(nextStation[station]);
        }
        return count;
    }

    public static void main(String[] args) throws InterruptedException {
        int n = 1_000_000;
        nextStation = new int[n];
        for (int i = 0; i < n; i++) nextStation[i] = i + 1 < n ? i + 1 : -1;

        try {
            visited = 0;
            visitRecursive(0);
            System.out.println("main thread: visited " + visited);
        } catch (StackOverflowError e) {
            System.out.println("main thread: StackOverflowError before the end of the route");
        }

        Thread big = new Thread(null, () -> {
            visited = 0;
            visitRecursive(0);
        }, "solver", 512L << 20);                       // stack size in bytes: a request, not a promise
        big.start();
        big.join();
        System.out.println("thread with a 512 MB stack: visited " + visited);

        System.out.println("iterative with an ArrayDeque: visited " + visitIterative(0));
    }
}
