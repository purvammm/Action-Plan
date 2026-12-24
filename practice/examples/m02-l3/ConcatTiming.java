import java.util.Locale;

// Lesson 2.3 · timing: building a String of n characters with += in a loop against one
// StringBuilder. Times depend on the machine; the shape does not: doubling n roughly
// quadruples the += time, while the StringBuilder time stays around a millisecond.
public class ConcatTiming {
    static String withPlus(int n) {
        String s = "";
        for (int i = 0; i < n; i++) s += (char) ('A' + i % 26);    // copies all of s every time
        return s;
    }

    static String withBuilder(int n) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) sb.append((char) ('A' + i % 26));  // amortised O(1) per append
        return sb.toString();
    }

    public static void main(String[] args) {
        withPlus(2_000);                                                // a short warm-up for the JIT
        withBuilder(2_000);
        for (int n = 10_000; n <= 160_000; n *= 2) {
            long t0 = System.nanoTime();
            String a = withPlus(n);
            long t1 = System.nanoTime();
            String b = withBuilder(n);
            long t2 = System.nanoTime();
            if (!a.equals(b)) throw new AssertionError("the two strings differ");
            System.out.println(String.format(Locale.ROOT, "n = %6d   += %8.1f ms   StringBuilder %6.2f ms",
                    n, (t1 - t0) / 1e6, (t2 - t1) / 1e6));
        }
    }
}
