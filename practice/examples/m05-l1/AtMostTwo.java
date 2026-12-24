import java.util.Arrays;

public class AtMostTwo {
    // Keeps at most two copies of each value of a sorted array (LeetCode 80) and returns the new length.
    // The keep test compares with the output, nums[write - 2], whose values are final.
    static int keepAtMostTwo(int[] nums) {
        int write = 0;
        for (int read = 0; read < nums.length; read++) {
            if (write < 2 || nums[read] != nums[write - 2]) {
                nums[write] = nums[read];
                write++;
            }
        }
        return write;
    }

    // The same with the test against nums[read - 2]: that slot may already have been overwritten.
    static int comparesWithInput(int[] nums) {
        int write = 0;
        for (int read = 0; read < nums.length; read++) {
            if (read < 2 || nums[read] != nums[read - 2]) {
                nums[write] = nums[read];
                write++;
            }
        }
        return write;
    }

    public static void main(String[] args) {
        int[] nums = {1, 1, 1, 2, 2, 2, 3};
        int k = keepAtMostTwo(nums);
        System.out.println(k + " " + Arrays.toString(Arrays.copyOf(nums, k)));

        int[] again = {1, 1, 1, 2, 2, 2, 3};
        int bad = comparesWithInput(again);
        System.out.println("nums[read - 2] version: " + bad + " " + Arrays.toString(Arrays.copyOf(again, bad)));
    }
}
