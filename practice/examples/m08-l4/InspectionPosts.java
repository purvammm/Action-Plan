import java.util.Arrays;

public class InspectionPosts {
    static int checks = 0;

    // How many posts the greedy places when every two posts must be at least gap km apart:
    // the first post at the first station, each next one at the first station gap or more further on.
    static int postsPlaced(int[] km, int gap) {
        checks++;
        int placed = 1, last = km[0];
        for (int i = 1; i < km.length; i++) {
            if (km[i] - last >= gap) {
                placed++;
                last = km[i];
            }
        }
        return placed;
    }

    // The widest gap that still fits k posts (2 <= k <= number of stations).
    // feasible(gap) = postsPlaced(gap) >= k is true ... true, false ... false, so search for the
    // first infeasible gap and step back one.
    // Invariant: every gap below lo is feasible; gap hi is infeasible.
    static int widestGap(int[] km, int k) {
        int lo = 1, hi = km[km.length - 1] - km[0] + 1;   // two posts can never be further apart than the span
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            int placed = postsPlaced(km, mid);
            boolean infeasible = placed < k;
            System.out.printf("  lo=%3d hi=%3d mid=%3d placed=%d %s%n", lo, hi, mid, placed, infeasible ? "too few: hi = mid" : "fits: lo = mid + 1");
            if (infeasible) hi = mid;
            else lo = mid + 1;
        }
        return lo - 1;
    }

    public static void main(String[] args) {
        // Km posts of the stations on one Rail Saathi line, sorted.
        int[] km = {0, 14, 22, 35, 41, 58, 63, 77, 90, 104};
        int k = 4;
        System.out.println("stations at km " + Arrays.toString(km) + ", " + k + " inspection posts");
        int best = widestGap(km, k);
        System.out.println("widest gap = " + best + " km after " + checks + " checks");

        checks = 0;
        int linear = 0;
        for (int gap = 1; gap <= km[km.length - 1] - km[0]; gap++) if (postsPlaced(km, gap) >= k) linear = gap;
        System.out.println("linear scan over every gap: " + linear + " km after " + checks + " checks");
    }
}
