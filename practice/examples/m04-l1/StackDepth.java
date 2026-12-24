public class StackDepth {
    static int depth;

    static int down(int n) {                           // no base case: it can only stop by overflowing
        depth++;
        return down(n - 1) + 1;
    }

    static boolean overflowsBetween(long low, long high) {
        depth = 0;
        try {
            down(1);
        } catch (StackOverflowError e) {
            // the depth reached varies from run to run (the JIT compiles hot code into smaller frames)
        }
        return depth > low && depth < high;
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("default stack: overflow after 1 000 to 100 000 calls: " + overflowsBetween(1_000, 100_000));
        boolean[] big = new boolean[1];
        Thread t = new Thread(null, () -> big[0] = overflowsBetween(1_000_000, Long.MAX_VALUE), "big-stack", 64L << 20);
        t.start();
        t.join();
        System.out.println("64 MB thread stack: more than 1 000 000 calls: " + big[0]);
    }
}
