// Mirror of the sorting/heap engine (src/app/widgets/sorting.js): heapsort. Heapify turns nums into
// a max-heap by sifting every parent down, from the last parent n / 2 - 1 to the root; then each
// round swaps the root (the largest value) to the end of the heap and sifts the new root down.
// The children of index i are 2i + 1 and 2i + 2; a parent that is >= its bigger child stops. The
// subgoal of a sift step says which phase it belongs to: end == n only while heapify runs.
// Check: node tools/verify-widgets.mjs --only sorting/heap
import java.util.*;

class Heap {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> heapSort(in.ints("nums")));
    }

    // @code-start
    static void heapSort(int[] nums) {
        int n = nums.length;
        Steps.after("Start with the array as a tree", "nums", nums); // @step
        for (int i = n / 2 - 1; i >= 0; i--) {
            siftDown(nums, i, n);
        }
        for (int end = n - 1; end > 0; end--) {
            swap(nums, 0, end);
            Steps.after("Swap the largest to the end", "end", end, "nums", nums); // @step
            siftDown(nums, 0, end);
        }
    }

    static void siftDown(int[] nums, int i, int end) {
        while (2 * i + 1 < end) {
            int child = 2 * i + 1;
            if (child + 1 < end && nums[child + 1] > nums[child]) {
                child++;
            }
            if (nums[i] >= nums[child]) {
                Steps.before(end == nums.length ? "Heapify: sift each parent down" : "Sift the new root down", "end", end, "i", i, "child", child, "nums", nums); // @step
                return;
            }
            swap(nums, i, child);
            i = child;
            Steps.after(end == nums.length ? "Heapify: sift each parent down" : "Sift the new root down", "end", end, "i", i, "child", child, "nums", nums); // @step
        }
    }

    static void swap(int[] nums, int i, int j) {
        int t = nums[i];
        nums[i] = nums[j];
        nums[j] = t;
    }
    // @code-end
}
