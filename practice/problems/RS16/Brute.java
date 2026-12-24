import java.util.*;

class Brute {
    // Every subset of the coupons by bitmask (n is small in the stress test): keep those that sum
    // to the fare, sort each one, and let a set drop the repeats. O(2^n * n) time.
    public List<List<Integer>> couponCombinations(int[] coupons, int fare) {
        int n = coupons.length;
        Set<List<Integer>> found = new LinkedHashSet<>();
        for (int mask = 0; mask < (1 << n); mask++) {
            List<Integer> pick = new ArrayList<>();
            int sum = 0;
            for (int i = 0; i < n; i++) if ((mask >> i & 1) == 1) { pick.add(coupons[i]); sum += coupons[i]; }
            if (sum != fare) continue;
            Collections.sort(pick);
            found.add(pick);
        }
        return new ArrayList<>(found);
    }
}
