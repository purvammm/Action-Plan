import java.util.*;

// Lesson 12.3 · The k-th largest of n = 10^6 random ints: how many comparisons does each method make?
// Counts, not times, so every run prints the same numbers.
public class TopKCount {
    static long cmp;                                   // comparisons made so far

    public static void main(String[] args) {
        int n = 1_000_000;
        Random rnd = new Random(2027);
        int[] data = new int[n];
        for (int i = 0; i < n; i++) data[i] = rnd.nextInt();
        Comparator<Integer> counting = (a, b) -> { cmp++; return Integer.compare(a, b); };

        System.out.printf(Locale.ROOT, "%-34s %12s %12s %12s%n", "comparisons (n = 1 000 000)", "k = 10", "k = 1 000", "k = 100 000");
        long[][] rows = new long[4][3];
        int[] ks = {10, 1_000, 100_000};
        int[][] answers = new int[4][3];
        for (int c = 0; c < 3; c++) {
            int k = ks[c];
            cmp = 0;                                       // 1. offer every value, poll when the heap holds k + 1
            PriorityQueue<Integer> heap = new PriorityQueue<>(counting);
            for (int x : data) {
                heap.offer(x);
                if (heap.size() > k) heap.poll();
            }
            rows[0][c] = cmp;
            answers[0][c] = heap.peek();

            cmp = 0;                                       // 2. the same, but skip values that cannot enter
            heap = new PriorityQueue<>(counting);
            for (int x : data) {
                if (heap.size() < k) heap.offer(x);
                else if (counting.compare(x, heap.peek()) > 0) {
                    heap.poll();
                    heap.offer(x);
                }
            }
            rows[1][c] = cmp;
            answers[1][c] = heap.peek();

            cmp = 0;                                       // 3. quickselect, random pivot, three-way partition
            answers[2][c] = quickselect(data.clone(), n - k, new Random(7));
            rows[2][c] = cmp;

            cmp = 0;                                       // 4. sort everything (TimSort on Integer[])
            Integer[] boxed = new Integer[n];
            for (int i = 0; i < n; i++) boxed[i] = data[i];
            Arrays.sort(boxed, counting);
            rows[3][c] = cmp;
            answers[3][c] = boxed[n - k];
        }
        String[] names = {"heap of size k: offer, then poll", "heap of size k: compare with peek", "quickselect", "sort, then index n - k"};
        for (int r = 0; r < 4; r++)
            System.out.printf(Locale.ROOT, "%-34s %,12d %,12d %,12d%n", names[r], rows[r][0], rows[r][1], rows[r][2]);
        boolean same = true;
        for (int c = 0; c < 3; c++) for (int r = 1; r < 4; r++) same &= answers[r][c] == answers[0][c];
        System.out.println("all four methods return the same k-th largest: " + same);
    }

    // The value that belongs at index target of the sorted order. Reorders nums.
    static int quickselect(int[] nums, int target, Random rnd) {
        int lo = 0, hi = nums.length - 1;
        while (true) {
            int pivot = nums[lo + rnd.nextInt(hi - lo + 1)];
            int lt = lo, i = lo, gt = hi;
            while (i <= gt) {
                cmp++;
                if (nums[i] < pivot) swap(nums, lt++, i++);
                else {
                    cmp++;
                    if (nums[i] > pivot) swap(nums, i, gt--);
                    else i++;
                }
            }
            if (target < lt) hi = lt - 1;
            else if (target > gt) lo = gt + 1;
            else return pivot;
        }
    }

    static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
