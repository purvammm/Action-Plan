import java.lang.management.ManagementFactory;
import java.util.Locale;

// Lesson 2.3 · how many bytes an operation allocates, read from the JVM's per-thread allocation
// counter (a HotSpot monitoring call). Each measurement is taken three times and the smallest kept.
public class CopyCost {
    static final com.sun.management.ThreadMXBean MX =
            (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
    static Object keep;                              // stops the JIT from dropping unused results

    static long bytes(Runnable op) {
        long best = Long.MAX_VALUE;
        for (int k = 0; k < 3; k++) {
            long before = MX.getCurrentThreadAllocatedBytes();
            op.run();
            best = Math.min(best, MX.getCurrentThreadAllocatedBytes() - before);
        }
        return best;
    }

    static String size(long b) {
        return b >= 1_000_000 ? String.format(Locale.ROOT, "%.1f MB", b / 1e6) : String.format(Locale.ROOT, "%.1f KB", b / 1e3);
    }

    public static void main(String[] args) {
        System.out.println("new int[100000]:     " + bytes(() -> keep = new int[100_000]) + " bytes");
        String text = "x".repeat(100_000);           // 100 000 Latin-1 characters
        System.out.println("substring(0, 50000): " + bytes(() -> keep = text.substring(0, 50_000)) + " bytes");
        System.out.println("substring(10, 15):   " + bytes(() -> keep = text.substring(10, 15)) + " bytes");
        System.out.println("toCharArray():       " + bytes(() -> keep = text.toCharArray()) + " bytes");
        System.out.println("charAt(50000):       " + bytes(() -> keep = text.charAt(50_000)) + " bytes");

        int n = 10_000;
        long plus = bytes(() -> {
            String s = "";
            for (int i = 0; i < n; i++) s += 'x';
            keep = s;
        });
        long builder = bytes(() -> {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < n; i++) sb.append('x');
            keep = sb.toString();
        });
        System.out.println(n + " appends with +=:            " + size(plus));
        System.out.println(n + " appends with StringBuilder: " + size(builder));
    }
}
