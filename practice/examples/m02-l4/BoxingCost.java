import java.lang.management.ManagementFactory;
import java.util.*;

// Lesson 2.4 · the memory cost of boxing: one million ints in an int[] against one million
// Integer objects in an ArrayList, read from the JVM's per-thread allocation counter.
public class BoxingCost {
    static final com.sun.management.ThreadMXBean MX =
            (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
    static Object keep;                                // keeps each structure reachable

    static String mb(long bytes) { return String.format(Locale.ROOT, "%5.1f MB", bytes / 1e6); }

    public static void main(String[] args) {
        int n = 1_000_000;
        long t0 = MX.getCurrentThreadAllocatedBytes();
        int[] fares = new int[n];
        for (int i = 0; i < n; i++) fares[i] = 1_000 + i;              // above 127: no cached Integers
        long t1 = MX.getCurrentThreadAllocatedBytes();
        List<Integer> presized = new ArrayList<>(n);
        for (int i = 0; i < n; i++) presized.add(1_000 + i);
        long t2 = MX.getCurrentThreadAllocatedBytes();
        List<Integer> grown = new ArrayList<>();
        for (int i = 0; i < n; i++) grown.add(1_000 + i);
        long t3 = MX.getCurrentThreadAllocatedBytes();
        Map<Integer, Integer> seatsOf = new HashMap<>();
        for (int i = 0; i < 100_000; i++) seatsOf.put(1_000 + i, 2_000 + i);
        long t4 = MX.getCurrentThreadAllocatedBytes();
        keep = List.of(fares, presized, grown, seatsOf);
        System.out.println("int[1000000]                        " + mb(t1 - t0));
        System.out.println("new ArrayList<Integer>(n), n adds   " + mb(t2 - t1));
        System.out.println("new ArrayList<Integer>(), n adds    " + mb(t3 - t2));
        System.out.println("HashMap<Integer, Integer>, 1e5 puts " + mb(t4 - t3));
    }
}
