import java.util.ArrayDeque;
import java.util.Deque;

class CallStackTemplates {
    // One call per smaller input. fareFrom(fares, i) returns fares[i] + ... + fares[n - 1].
    // Base case: the smallest input the recursion can reach, the empty suffix (i == n).
    // Progress: n - i drops by one in every call, so at most n + 1 frames are open at once.
    static long fareFrom(int[] fares, int i) {
        if (i == fares.length) return 0;           // smallest input: answered without another call
        long rest = fareFrom(fares, i + 1);        // this frame waits here with its own i
        return fares[i] + rest;                    // work after the call runs on the way back up
    }

    // The same computation with the stack made explicit, which is what the JVM does for you.
    // Each index on the stack stands for a frame that is waiting for the answer of fareFrom(i + 1).
    static long fareFromWithStack(int[] fares) {
        Deque<Integer> waiting = new ArrayDeque<>();
        for (int i = 0; i < fares.length; i++) waiting.push(i);   // the way down: one frame per call
        long result = 0;                                         // the base case's answer
        while (!waiting.isEmpty()) result = fares[waiting.pop()] + result;   // the way back up, newest first
        return result;
    }

    // Two calls per frame: the call tree branches, but the stack only ever holds one path of it.
    // fib(n - 1) and fib(n - 2) reach 1 and 0, so both must be base cases.
    static long fib(int n) {
        if (n <= 1) return n;
        return fib(n - 1) + fib(n - 2);            // n frames deep at most, about 1.6^n calls in all
    }

    // Deep recursion where a judge allows it: run the work on a thread with a larger stack.
    static long onBigStack(int[] fares) throws InterruptedException {
        long[] out = new long[1];
        Thread t = new Thread(null, () -> out[0] = fareFrom(fares, 0), "big-stack", 256L << 20);
        t.start();
        t.join();
        return out[0];
    }
}
