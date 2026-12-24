// Lesson 3.4 · Recursion stack space. A recursive walk along a line of n stations keeps one stack
// frame for every station whose call has not returned yet, so it needs O(n) stack space even
// though it allocates nothing. With n = 10^6 the default thread stack overflows (1024 KB on
// Linux/x64 and macOS/x64 according to the java command's documentation; on Windows it depends
// on the system). Writing it as a tail call does not help, because the JVM does not remove tail
// calls. The same method runs on a thread created with a bigger stack, and a loop needs no extra
// stack at all.
// Run: java --source 21 StackDepth.java
import java.util.Arrays;

public class StackDepth {
    // seats[i] + seats[i + 1] + ... + seats[n - 1], one call per station
    static long walk(int[] seats, int i) {
        if (i == seats.length) return 0;
        return seats[i] + walk(seats, i + 1);
    }

    // the same sum with the addition done before the call: a tail call, still one frame per call
    static long walkTail(int[] seats, int i, long acc) {
        if (i == seats.length) return acc;
        return walkTail(seats, i + 1, acc + seats[i]);
    }

    static long walkLoop(int[] seats) {
        long total = 0;
        for (int s : seats) total += s;
        return total;
    }

    public static void main(String[] args) throws InterruptedException {
        int n = 1_000_000;
        int[] seats = new int[n];
        Arrays.fill(seats, 2);

        try {
            System.out.println("recursion on the main thread: " + walk(seats, 0));
        } catch (StackOverflowError e) {
            System.out.println("recursion on the main thread: StackOverflowError");
        }

        try {
            System.out.println("tail recursion on the main thread: " + walkTail(seats, 0, 0));
        } catch (StackOverflowError e) {
            System.out.println("tail recursion on the main thread: StackOverflowError");
        }

        long[] result = new long[1];
        Thread big = new Thread(null, () -> result[0] = walk(seats, 0), "big-stack", 512L << 20);   // 512 MB
        big.start();
        big.join();
        System.out.println("recursion on a thread with a 512 MB stack: " + result[0]);

        System.out.println("a loop: " + walkLoop(seats));
    }
}
