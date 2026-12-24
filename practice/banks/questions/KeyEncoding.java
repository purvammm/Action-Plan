// KeyEncoding.java · keys for grid cells and DP states: how many distinct hash codes a record,
// a packed Long and an int id give for a 1000 x 1000 grid, what that does to HashSet time, the
// sign-extension bug when packing two ints into a long, and string keys for memoisation.
// Questions: int-record-keys, java-memo-keys.
// Run: java --source 21 KeyEncoding.java          (lines starting with [timing] vary)
import java.lang.management.ManagementFactory;
import java.util.*;

public class KeyEncoding {
    record Cell(int r, int c) {}
    static final com.sun.management.ThreadMXBean MX = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();

    public static void main(String[] args) {
        int side = 1000;
        Set<Integer> recordHashes = new HashSet<>(), longHashes = new HashSet<>(), idHashes = new HashSet<>();
        for (int r = 0; r < side; r++) for (int c = 0; c < side; c++) {
            recordHashes.add(new Cell(r, c).hashCode());
            longHashes.add(Long.hashCode((long) r << 32 | c));
            idHashes.add(Integer.hashCode(r * side + c));
        }
        System.out.println("new Cell(2, 3).hashCode() = " + new Cell(2, 3).hashCode() + " (31 * 2 + 3 = " + (31 * 2 + 3) + ")");
        System.out.println("distinct hash codes over 1 000 000 cells: record Cell(r, c) " + recordHashes.size()
            + ", Long r << 32 | c " + longHashes.size() + ", int r * 1000 + c " + idHashes.size());

        // Time: 1 000 000 adds and 1 000 000 contains.
        for (int warm = 0; warm < 2; warm++) { runCells(side); runLongs(side); runIds(side); }
        long t0 = System.nanoTime(); int s1 = runCells(side); long t1 = System.nanoTime(); int s2 = runLongs(side); long t2 = System.nanoTime(); int s3 = runIds(side); long t3 = System.nanoTime();
        boolean[] seen = new boolean[side * side]; int s4 = 0;
        for (int r = 0; r < side; r++) for (int c = 0; c < side; c++) seen[r * side + c] = true;
        for (int r = 0; r < side; r++) for (int c = 0; c < side; c++) if (seen[r * side + c]) s4++;
        long t4 = System.nanoTime();
        System.out.printf("[timing] add + contains of 10^6 cells: HashSet<Cell> %.0f ms, HashSet<Long> %.0f ms, HashSet<Integer> ids %.0f ms, boolean[] %.1f ms (%d %d %d %d)%n",
            (t1 - t0) / 1e6, (t2 - t1) / 1e6, (t3 - t2) / 1e6, (t4 - t3) / 1e6, s1, s2, s3, s4);

        // Packing (i, j) into one long: a negative j sign-extends and wipes out i.
        int i = 5, j = -1;
        long bad = (long) i << 32 | j, good = (long) i << 32 | (j & 0xffffffffL);
        System.out.println("pack (5, -1): (long) i << 32 | j = " + bad + " -> i = " + (int) (bad >> 32) + "; with j & 0xffffffffL = " + good + " -> i = " + (int) (good >> 32) + ", j = " + (int) good);

        // String keys build a new String on every lookup; Long keys box (above 127); an array allocates nothing.
        Map<String, Long> byString = new HashMap<>();
        Map<Long, Long> byLong = new HashMap<>();
        long[][] table = new long[1000][1000];
        for (int a = 0; a < 1000; a++) for (int b = 0; b < 1000; b++) { byString.put(a + "," + b, 1L); byLong.put((long) a * 1000 + b, 1L); }
        long sum = 0;
        long m0 = MX.getCurrentThreadAllocatedBytes();
        for (int a = 0; a < 1000; a++) for (int b = 0; b < 1000; b++) sum += byString.get(a + "," + b);
        long m1 = MX.getCurrentThreadAllocatedBytes();
        for (int a = 0; a < 1000; a++) for (int b = 0; b < 1000; b++) sum += byLong.get((long) a * 1000 + b);
        long m2 = MX.getCurrentThreadAllocatedBytes();
        for (int a = 0; a < 1000; a++) for (int b = 0; b < 1000; b++) sum += table[a][b] + 1;
        long m3 = MX.getCurrentThreadAllocatedBytes();
        System.out.printf("10^6 memo lookups allocate: String keys \"a,b\" %.1f MB, Long keys a * 1000 + b %.1f MB, long[][] %.1f MB (sum %d)%n", (m1 - m0) / 1e6, (m2 - m1) / 1e6, (m3 - m2) / 1e6, sum);
    }
    static int runCells(int side) { Set<Cell> s = new HashSet<>(); for (int r = 0; r < side; r++) for (int c = 0; c < side; c++) s.add(new Cell(r, c)); int k = 0; for (int r = 0; r < side; r++) for (int c = 0; c < side; c++) if (s.contains(new Cell(r, c))) k++; return k; }
    static int runLongs(int side) { Set<Long> s = new HashSet<>(); for (int r = 0; r < side; r++) for (int c = 0; c < side; c++) s.add((long) r << 32 | c); int k = 0; for (int r = 0; r < side; r++) for (int c = 0; c < side; c++) if (s.contains((long) r << 32 | c)) k++; return k; }
    static int runIds(int side) { Set<Integer> s = new HashSet<>(); for (int r = 0; r < side; r++) for (int c = 0; c < side; c++) s.add(r * side + c); int k = 0; for (int r = 0; r < side; r++) for (int c = 0; c < side; c++) if (s.contains(r * side + c)) k++; return k; }
}
