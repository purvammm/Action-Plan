// Mirror of the sorting/insertion engine (src/app/widgets/sorting.js): insertion sort. nums[0..i) is
// sorted; the key nums[i] is lifted out, bigger values shift one place right, and the key drops
// into the gap. Equal values never shift past each other (the test is nums[j] > key), so the
// sort is stable.
// Check: node tools/verify-widgets.mjs --only sorting/insertion
import java.util.*;

class Insertion {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> insertionSort(in.ints("nums")));
    }

    // @code-start
    static void insertionSort(int[] nums) {
        Steps.after("Start with a sorted prefix of one", "nums", nums); // @step
        for (int i = 1; i < nums.length; i++) {
            int key = nums[i];
            int j = i - 1;
            Steps.after("Lift out the next key", "i", i, "j", j, "key", key, "nums", nums); // @step
            while (j >= 0 && nums[j] > key) {
                nums[j + 1] = nums[j];
                j--;
                Steps.after("Shift bigger values right", "i", i, "j", j, "key", key, "nums", nums); // @step
            }
            nums[j + 1] = key;
            Steps.after("Drop the key into the gap", "i", i, "j", j, "key", key, "nums", nums); // @step
        }
    }
    // @code-end
}
