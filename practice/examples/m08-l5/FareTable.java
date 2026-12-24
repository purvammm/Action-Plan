import java.util.Arrays;

public class FareTable {
    // How many fares are <= x? Rows and columns are both sorted, so walk a staircase from the
    // bottom-left corner: each step either counts a whole column prefix or moves up one row.
    static int countAtMost(int[][] fare, int x) {
        int n = fare.length, m = fare[0].length, r = n - 1, c = 0, count = 0;
        while (r >= 0 && c < m) {
            if (fare[r][c] <= x) {
                count += r + 1;        // fare[0..r][c] are all <= x
                c++;
            } else {
                r--;                   // fare[r][c..m-1] are all > x
            }
        }
        return count;
    }

    // The k-th smallest fare (1-based): the smallest value v with countAtMost(v) >= k.
    // The predicate is monotone in v, and the answer is always a fare in the table.
    static int kthSmallest(int[][] fare, int k, boolean show) {
        int lo = fare[0][0], hi = fare[fare.length - 1][fare[0].length - 1];
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            int count = countAtMost(fare, mid);
            if (show) System.out.printf("  lo=%d hi=%d mid=%d count(<= mid)=%d%n", lo, hi, mid, count);
            if (count >= k) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    public static void main(String[] args) {
        // Rail Saathi fares in rupees: rows are distance bands, columns are classes; both directions sorted.
        int[][] fare = {
            { 90, 140, 260, 410},
            {120, 190, 330, 520},
            {150, 240, 395, 640},
            {185, 300, 470, 760}
        };
        System.out.println("fares <= 250: " + countAtMost(fare, 250));
        System.out.println("8th cheapest fare:");
        int eighth = kthSmallest(fare, 8, true);
        System.out.println("  answer " + eighth);
        int[] all = Arrays.stream(fare).flatMapToInt(Arrays::stream).sorted().toArray();
        System.out.println("sorted copy: " + Arrays.toString(all));
        boolean agree = true;
        for (int k = 1; k <= all.length; k++) agree &= kthSmallest(fare, k, false) == all[k - 1];
        System.out.println("binary search on the value agrees with the sorted copy for every k: " + agree);
    }
}
