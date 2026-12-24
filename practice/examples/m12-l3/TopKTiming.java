import java.util.*;

// Lesson 12.3 · Timing (compiled by the course tools, not run, because times differ between runs):
// the k-th largest of n = 10^6 random ints by a heap of size k, by quickselect and by sorting.
// Run it yourself with: java --source 21 TopKTiming.java
public class TopKTiming {
    public static void main(String[] args) {
        int n = 1_000_000;
        Random rnd = new Random(2027);
        int[] data = new int[n];
        for (int i = 0; i < n; i++) data[i] = rnd.nextInt();
        int[] ks = {10, 1_000, 100_000};
        long sink = 0;
        for (int round = 0; round < 6; round++) {          // the first rounds warm up the JIT compiler
            boolean report = round == 5;
            if (report) System.out.printf(Locale.ROOT, "%-30s %10s %10s %10s%n", "milliseconds (n = 1 000 000)", "k = 10", "k = 1 000", "k = 100 000");
            double[][] ms = new double[3][3];
            for (int c = 0; c < 3; c++) {
                int k = ks[c];
                long t0 = System.nanoTime();
                PriorityQueue<Integer> heap = new PriorityQueue<>();
                for (int x : data) {
                    if (heap.size() < k) heap.offer(x);
                    else if (x > heap.peek()) { heap.poll(); heap.offer(x); }
                }
                sink += heap.peek();
                long t1 = System.nanoTime();
                sink += quickselect(data.clone(), n - k, new Random(7));
                long t2 = System.nanoTime();
                int[] copy = data.clone();
                Arrays.sort(copy);
                sink += copy[n - k];
                long t3 = System.nanoTime();
                ms[0][c] = (t1 - t0) / 1e6;
                ms[1][c] = (t2 - t1) / 1e6;
                ms[2][c] = (t3 - t2) / 1e6;
            }
            if (report) {
                String[] names = {"heap of size k (peek first)", "quickselect (copy first)", "Arrays.sort(int[]) (copy)"};
                for (int r = 0; r < 3; r++) System.out.printf(Locale.ROOT, "%-30s %10.1f %10.1f %10.1f%n", names[r], ms[r][0], ms[r][1], ms[r][2]);
            }
        }
        System.out.println("(checksum " + sink + ")");
    }

    static int quickselect(int[] nums, int target, Random rnd) {
        int lo = 0, hi = nums.length - 1;
        while (true) {
            int pivot = nums[lo + rnd.nextInt(hi - lo + 1)];
            int lt = lo, i = lo, gt = hi;
            while (i <= gt) {
                if (nums[i] < pivot) { int t = nums[lt]; nums[lt++] = nums[i]; nums[i++] = t; }
                else if (nums[i] > pivot) { int t = nums[gt]; nums[gt--] = nums[i]; nums[i] = t; }
                else i++;
            }
            if (target < lt) hi = lt - 1;
            else if (target > gt) lo = gt + 1;
            else return pivot;
        }
    }
}
