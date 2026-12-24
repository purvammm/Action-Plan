import java.util.HashSet;
import java.util.Set;

public class SeenBefore {
    // The first ticket number scanned a second time at a station gate, or -1.
    static long firstReuse(long[] scans) {
        Set<Long> seen = new HashSet<>();               // before i: every ticket in scans[0..i)
        for (long t : scans) {
            if (!seen.add(t)) return t;                 // add returns false when t was already there
        }
        return -1;
    }

    public static void main(String[] args) {
        long[] scans = {8_801_234_567L, 8_801_234_999L, 8_801_230_000L, 8_801_234_999L, 8_801_234_567L};
        System.out.println("first reuse: " + firstReuse(scans));

        // A set also answers questions about neighbouring values, whatever their positions:
        Set<Integer> platforms = new HashSet<>();
        for (int p : new int[]{7, 3, 4, 9}) platforms.add(p);
        System.out.println("4 has a neighbour 3: " + platforms.contains(4 - 1) + ", 9 has a neighbour 10: " + platforms.contains(9 + 1));
    }
}
