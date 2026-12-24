// Mirror of the sorting/quickselect engine (src/app/widgets/sorting.js): the kth largest value
// (LeetCode 215) with the Lomuto partition and the last value as the pivot. The kth largest is
// the value at index n - k in sorted order; after each partition the pivot is in its final place
// p, and only the side that holds the target index is kept: the tail recursion of the textbook
// version, written as a loop.
// Check: node tools/verify-widgets.mjs --only sorting/quickselect
import java.util.*;

class Quickselect {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> findKthLargest(in.ints("nums"), in.integer("k")));
    }

    // @code-start
    static int findKthLargest(int[] nums, int k) {
        int target = nums.length - k;
        int lo = 0, hi = nums.length - 1;
        Steps.after("Aim at index n - k", "lo", lo, "hi", hi, "k", k, "target", target, "nums", nums); // @step
        while (lo < hi) {
            int p = partition(nums, lo, hi);
            if (p == target) {
                Steps.before("Keep only the side with the target", "lo", lo, "hi", hi, "p", p, "k", k, "target", target, "nums", nums); // @step
                return nums[p];
            }
            if (p < target) {
                lo = p + 1;
                Steps.after("Keep only the side with the target", "lo", lo, "hi", hi, "p", p, "k", k, "target", target, "nums", nums); // @step
            } else {
                hi = p - 1;
                Steps.after("Keep only the side with the target", "lo", lo, "hi", hi, "p", p, "k", k, "target", target, "nums", nums); // @step
            }
        }
        Steps.before("One value is left: the answer", "lo", lo, "hi", hi, "k", k, "target", target, "nums", nums); // @step
        return nums[lo];
    }

    static int partition(int[] nums, int lo, int hi) {
        int pivot = nums[hi];
        int i = lo;
        Steps.after("Take the last value as the pivot", "lo", lo, "hi", hi, "pivot", pivot, "i", i, "nums", nums); // @step
        for (int j = lo; j < hi; j++) {
            if (nums[j] >= pivot) Steps.before("Scan: smaller values go left of i", "lo", lo, "hi", hi, "pivot", pivot, "i", i, "j", j, "nums", nums); // @step
            if (nums[j] < pivot) {
                swap(nums, i, j);
                i++;
                Steps.after("Scan: smaller values go left of i", "lo", lo, "hi", hi, "pivot", pivot, "i", i, "j", j, "nums", nums); // @step
            }
        }
        swap(nums, i, hi);
        Steps.after("Put the pivot between the parts", "lo", lo, "hi", hi, "pivot", pivot, "i", i, "nums", nums); // @step
        return i;
    }

    static void swap(int[] nums, int i, int j) {
        int t = nums[i];
        nums[i] = nums[j];
        nums[j] = t;
    }
    // @code-end
}
