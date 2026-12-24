// Mirror of the sorting/quick engine (src/app/widgets/sorting.js): quicksort with the Lomuto
// partition and the last value as the pivot. During a partition nums[lo..i) < pivot and
// nums[i..j) >= pivot; the pivot then swaps into index i, its final place. swap counts every call,
// including the ones where i == j and nothing moves, as Lomuto makes them.
// Check: node tools/verify-widgets.mjs --only sorting/quick
import java.util.*;

class Quick {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> sort(in.ints("nums")));
    }

    // @code-start
    static int swaps;

    static int sort(int[] nums) {
        swaps = 0;
        Steps.after("Start the sort", "nums", nums, "swaps", swaps); // @step
        quickSort(nums, 0, nums.length - 1);
        Steps.before("Return the swap count", "nums", nums, "swaps", swaps); // @step
        return swaps;
    }

    static void quickSort(int[] nums, int lo, int hi) {
        if (lo >= hi) {
            return;
        }
        int p = partition(nums, lo, hi);
        quickSort(nums, lo, p - 1);
        quickSort(nums, p + 1, hi);
    }

    static int partition(int[] nums, int lo, int hi) {
        int pivot = nums[hi];
        int i = lo;
        Steps.after("Take the last value as the pivot", "lo", lo, "hi", hi, "pivot", pivot, "i", i, "nums", nums, "swaps", swaps); // @step
        for (int j = lo; j < hi; j++) {
            if (nums[j] >= pivot) Steps.before("Scan: smaller values go left of i", "lo", lo, "hi", hi, "pivot", pivot, "i", i, "j", j, "nums", nums, "swaps", swaps); // @step
            if (nums[j] < pivot) {
                swap(nums, i, j);
                i++;
                Steps.after("Scan: smaller values go left of i", "lo", lo, "hi", hi, "pivot", pivot, "i", i, "j", j, "nums", nums, "swaps", swaps); // @step
            }
        }
        swap(nums, i, hi);
        Steps.after("Put the pivot between the parts", "lo", lo, "hi", hi, "pivot", pivot, "i", i, "nums", nums, "swaps", swaps); // @step
        return i;
    }

    static void swap(int[] nums, int i, int j) {
        int t = nums[i];
        nums[i] = nums[j];
        nums[j] = t;
        swaps++;
    }
    // @code-end
}
