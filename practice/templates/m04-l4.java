import java.util.concurrent.ThreadLocalRandom;

class DivideConquerTemplates {
    // Divide and conquer: split into independent parts, solve each part once, combine.

    // 1. Merge sort that counts inversions (pairs i < j with nums[i] > nums[j]) while it merges.
    // sortCount(nums, buf, lo, hi) sorts nums[lo..hi) and returns the number of inversions inside it.
    static long sortCount(int[] nums, int[] buf, int lo, int hi) {
        if (hi - lo < 2) return 0;                         // zero or one value: sorted, no inversions
        int mid = lo + (hi - lo) / 2;
        long count = sortCount(nums, buf, lo, mid) + sortCount(nums, buf, mid, hi);
        // Invariant: buf[lo..k) holds the k - lo smallest values of both runs in order, and
        // count includes every cross pair whose right value has already been taken.
        int i = lo, j = mid, k = lo;
        while (i < mid && j < hi) {
            if (nums[i] <= nums[j]) buf[k++] = nums[i++];  // <=: equal values are not inversions; stable
            else {
                count += mid - i;                          // nums[j] is smaller than all of nums[i..mid)
                buf[k++] = nums[j++];
            }
        }
        while (i < mid) buf[k++] = nums[i++];              // leftovers of the left run
        while (j < hi) buf[k++] = nums[j++];               // leftovers of the right run
        System.arraycopy(buf, lo, nums, lo, hi - lo);
        return count;                                      // long: up to n(n - 1)/2 pairs
    }

    static long inversions(int[] nums) {
        int[] a = nums.clone();                            // sort a copy if the caller needs its order
        return sortCount(a, new int[a.length], 0, a.length);
    }

    // 2. Fast exponentiation: ONE recursive call on half the exponent, used twice.
    // powMod(base, e, mod) returns base^e mod mod for e >= 0 and 1 <= mod <= 2^31.
    static long powMod(long base, long e, long mod) {
        if (e == 0) return 1 % mod;
        long half = powMod(base, e / 2, mod);              // calling it twice would make this O(e)
        long result = half * half % mod;                   // both factors < mod, so the product fits in a long
        return e % 2 == 0 ? result : result * Math.floorMod(base, mod) % mod;
    }

    // 3. The shape of quickselect: partition around a pivot, then recurse into ONE side only.
    // select(nums, lo, hi, k) returns the value that sorting nums[lo..hi] would put at index k
    // (closed range, lo <= k <= hi). It reorders nums.
    static int select(int[] nums, int lo, int hi, int k) {
        if (lo == hi) return nums[lo];
        int pivot = nums[ThreadLocalRandom.current().nextInt(lo, hi + 1)];   // random: no bad inputs
        // Three-way partition: nums[lo..lt) < pivot, nums[lt..i) == pivot, nums(gt..hi] > pivot.
        int lt = lo, i = lo, gt = hi;
        while (i <= gt) {
            if (nums[i] < pivot) swap(nums, lt++, i++);
            else if (nums[i] > pivot) swap(nums, i, gt--);
            else i++;
        }
        if (k < lt) return select(nums, lo, lt - 1, k);    // only the side that holds index k
        if (k > gt) return select(nums, gt + 1, hi, k);
        return pivot;                                      // k lies in the block equal to the pivot
    }

    private static void swap(int[] a, int x, int y) {
        int t = a[x];
        a[x] = a[y];
        a[y] = t;
    }
}
