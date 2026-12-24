// Mirror of the sorting/merge engine (src/app/widgets/sorting.js): bottom-up merge sort. Runs of
// width 1, 2, 4, ... are merged in pairs, left to right, through one buffer; a run without a
// partner at the end waits for the next width. comparisons counts every nums[i] <= nums[j] test.
// Taking from the left run on a tie keeps the sort stable.
// Check: node tools/verify-widgets.mjs --only sorting/merge
import java.util.*;

class Merge {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> mergeSort(in.ints("nums")));
    }

    // @code-start
    static int mergeSort(int[] nums) {
        int n = nums.length;
        int[] buf = new int[n];
        int comparisons = 0;
        Steps.after("Start with runs of one value", "nums", nums, "comparisons", comparisons); // @step
        for (int width = 1; width < n; width *= 2) {
            for (int lo = 0; lo < n - width; lo += 2 * width) {
                int mid = lo + width;
                int hi = Math.min(lo + 2 * width, n);
                Steps.after("Pick two neighbouring runs", "width", width, "lo", lo, "mid", mid, "hi", hi, "nums", nums, "comparisons", comparisons); // @step
                int i = lo, j = mid, k = lo;
                while (i < mid && j < hi) {
                    comparisons++;
                    if (nums[i] <= nums[j]) {
                        buf[k++] = nums[i++];
                    } else {
                        buf[k++] = nums[j++];
                    }
                }
                while (i < mid) {
                    buf[k++] = nums[i++];
                }
                while (j < hi) {
                    buf[k++] = nums[j++];
                }
                System.arraycopy(buf, lo, nums, lo, hi - lo);
                Steps.after("Merge them into one sorted run", "width", width, "lo", lo, "mid", mid, "hi", hi, "nums", nums, "comparisons", comparisons); // @step
            }
        }
        Steps.before("Return the comparison count", "nums", nums, "comparisons", comparisons); // @step
        return comparisons;
    }
    // @code-end
}
