import java.lang.management.ManagementFactory;
import java.util.*;

// Lesson 2.4 · watching ArrayList grow. After every add we read the JVM's count of bytes this
// thread has allocated (a HotSpot monitoring call). An add that needs a bigger backing array
// allocates at least 16 + 4 bytes per element, so it shows up as a jump; we print those adds.
public class ArrayListGrowth {
    static final com.sun.management.ThreadMXBean MX =
            (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();

    public static void main(String[] args) {
        int n = 1_000_000;
        List<String> list = new ArrayList<>();       // no initial capacity given
        String seat = "seat";                         // one shared object, so add() boxes nothing
        List<Integer> fullAt = new ArrayList<>();     // the size at which the old array was full
        long copied = 0;
        long before = MX.getCurrentThreadAllocatedBytes();
        for (int i = 0; i < n; i++) {
            list.add(seat);
            long now = MX.getCurrentThreadAllocatedBytes();
            if (now - before >= 16 + 4L * (i + 1)) {  // a new backing array big enough for i + 1 elements
                fullAt.add(i);
                copied += i;                          // the i existing elements were copied into it
            }
            before = MX.getCurrentThreadAllocatedBytes();
        }
        System.out.println("new backing arrays: " + fullAt.size());
        System.out.println("capacity when full: " + fullAt.subList(0, 14) + " ... " + fullAt.getLast());
        StringBuilder ratios = new StringBuilder();
        for (int k = 2; k < 8; k++) ratios.append(String.format(Locale.ROOT, "%.2f ", fullAt.get(k + 1) / (double) fullAt.get(k)));
        System.out.println("growth ratios:      " + ratios.toString().trim());
        System.out.println(n + " adds copied " + copied + " references, "
                + String.format(Locale.ROOT, "%.2f", copied / (double) n) + " per add");
    }
}
