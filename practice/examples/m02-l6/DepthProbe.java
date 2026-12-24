// Lesson 2.6 · measuring how deep a simple recursion gets before StackOverflowError, on the main
// thread (the default stack) and on a thread that asks for 512 MB. The depth changes from run to
// run, because frames are larger before the JIT compiles the method than after.
public class DepthProbe {
    static int deepest;

    static int down(int depth) {
        deepest = depth;
        return down(depth + 1) + 1;
    }

    static int probe() {
        deepest = 0;
        try {
            down(1);
        } catch (StackOverflowError e) {
            // expected: deepest holds the last depth reached
        }
        return deepest;
    }

    static String group(int x) {                       // 1234567 -> "1 234 567"
        return String.valueOf(x).replaceAll("\\B(?=(\\d{3})+(?!\\d))", " ");
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("main thread, first probe:  " + group(probe()) + " calls");
        System.out.println("main thread, second probe: " + group(probe()) + " calls");
        int[] onBig = new int[1];
        Thread t = new Thread(null, () -> onBig[0] = probe(), "probe", 512L << 20);
        t.start();
        t.join();
        System.out.println("512 MB thread:             " + group(onBig[0]) + " calls");
    }
}
