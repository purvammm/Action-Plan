// Mirror of the recursion/merge-sort engine (src/app/widgets/recursion.js): top-down merge sort
// on the half-open range nums[lo..hi) with one shared scratch array, as in the reference
// solution of P0912. Both mergeSort and merge are frames on the call stack.
// Check: node tools/verify-widgets.mjs --only recursion/merge-sort
import java.util.*;

class MergeSort {
    static final List<String> frames = new ArrayList<>();
    static void enter(String label) { frames.add(label); }
    static void leave() { frames.remove(frames.size() - 1); }

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            frames.clear();
            sortArray(in.ints("nums"));
        });
    }

    // @code-start
    static void sortArray(int[] nums) {
        enter("sortArray"); // @step
        int[] buf = new int[nums.length];
        Steps.after("Set up the buffer", "nums", nums, "buf", buf, "stack", frames); // @step
        mergeSort(nums, buf, 0, nums.length);
    }

    static void mergeSort(int[] nums, int[] buf, int lo, int hi) {
        enter("mergeSort(" + lo + ", " + hi + ")"); Steps.after("Make the call", "lo", lo, "hi", hi, "nums", nums, "stack", frames); // @step
        if (hi - lo < 2) {
            Steps.before("Split until one value is left", "lo", lo, "hi", hi, "nums", nums, "stack", frames); leave(); // @step
            return;
        }
        int mid = lo + (hi - lo) / 2;
        Steps.after("Split until one value is left", "lo", lo, "hi", hi, "mid", mid, "nums", nums, "stack", frames); // @step
        mergeSort(nums, buf, lo, mid);
        mergeSort(nums, buf, mid, hi);
        merge(nums, buf, lo, mid, hi);
        leave(); // @step
    }

    static void merge(int[] nums, int[] buf, int lo, int mid, int hi) {
        enter("merge(" + lo + ", " + mid + ", " + hi + ")"); Steps.after("Make the call", "lo", lo, "mid", mid, "hi", hi, "nums", nums, "stack", frames); // @step
        int i = lo, j = mid, k = lo;
        while (i < mid && j < hi) {
            if (nums[i] <= nums[j]) {
                buf[k++] = nums[i++];
                Steps.after("Merge the two runs", "lo", lo, "mid", mid, "hi", hi, "i", i, "j", j, "k", k, "nums", nums, "buf", buf, "stack", frames); // @step
            } else {
                buf[k++] = nums[j++];
                Steps.after("Merge the two runs", "lo", lo, "mid", mid, "hi", hi, "i", i, "j", j, "k", k, "nums", nums, "buf", buf, "stack", frames); // @step
            }
        }
        while (i < mid) {
            buf[k++] = nums[i++];
            Steps.after("Merge the two runs", "lo", lo, "mid", mid, "hi", hi, "i", i, "j", j, "k", k, "nums", nums, "buf", buf, "stack", frames); // @step
        }
        while (j < hi) {
            buf[k++] = nums[j++];
            Steps.after("Merge the two runs", "lo", lo, "mid", mid, "hi", hi, "i", i, "j", j, "k", k, "nums", nums, "buf", buf, "stack", frames); // @step
        }
        System.arraycopy(buf, lo, nums, lo, hi - lo);
        Steps.after("Copy the merged run back", "lo", lo, "mid", mid, "hi", hi, "nums", nums, "buf", buf, "stack", frames); leave(); // @step
    }
    // @code-end
}
