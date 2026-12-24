import java.util.*;

public class MonotoneCheck {
    static int postsPlaced(int[] km, int gap) {
        int placed = 1, last = km[0];
        for (int i = 1; i < km.length; i++) {
            if (km[i] - last >= gap) {
                placed++;
                last = km[i];
            }
        }
        return placed;
    }

    // The predicate row over every candidate gap 1..span: T where it holds, F where it does not.
    static String row(int[] km, int k, boolean exact) {
        StringBuilder sb = new StringBuilder();
        for (int gap = 1; gap <= km[km.length - 1] - km[0]; gap++) {
            int placed = postsPlaced(km, gap);
            sb.append((exact ? placed == k : placed >= k) ? 'T' : 'F');
        }
        return sb.toString();
    }

    // Binary search with the given test for "this gap still works".
    static int search(int[] km, int k, boolean exact) {
        int lo = 1, hi = km[km.length - 1] - km[0] + 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            int placed = postsPlaced(km, mid);
            boolean works = exact ? placed == k : placed >= k;
            if (works) lo = mid + 1;
            else hi = mid;
        }
        return lo - 1;
    }

    static int linear(int[] km, int k) {
        int best = 0;
        for (int gap = 1; gap <= km[km.length - 1] - km[0]; gap++) if (postsPlaced(km, gap) >= k) best = gap;
        return best;
    }

    public static void main(String[] args) {
        int[] km = {0, 6, 11, 17, 18};
        int k = 3;
        System.out.println("stations at km " + Arrays.toString(km) + ", " + k + " posts; gaps 1.." + km[km.length - 1]);
        System.out.println("  placed >= 3: " + row(km, k, false));
        System.out.println("  placed == 3: " + row(km, k, true));
        System.out.println("  binary search with >=: " + search(km, k, false) + ", with ==: " + search(km, k, true) + ", linear scan: " + linear(km, k));

        Random rnd = new Random(8);
        int trials = 1000, wrongAtLeast = 0, wrongExactly = 0;
        for (int t = 0; t < trials; t++) {
            int n = 2 + rnd.nextInt(9);
            TreeSet<Integer> set = new TreeSet<>();
            while (set.size() < n) set.add(rnd.nextInt(60));
            int[] stations = set.stream().mapToInt(Integer::intValue).toArray();
            int posts = 2 + rnd.nextInt(n - 1);
            int truth = linear(stations, posts);
            if (search(stations, posts, false) != truth) wrongAtLeast++;
            if (search(stations, posts, true) != truth) wrongExactly++;
        }
        System.out.println(trials + " random lines: the >= search is wrong on " + wrongAtLeast + ", the == search on " + wrongExactly);
    }
}
