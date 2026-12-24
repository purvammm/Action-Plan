import java.util.Arrays;

// The "predict" task of lesson 6.1: opposite-end pointers on a small sorted array.
public class PairWalk {
    public static void main(String[] args) {
        int[] nums = {-4, -1, 0, 3, 5, 9};
        int target = 4;
        int left = 0, right = nums.length - 1, comparisons = 0;
        while (left < right) {
            int sum = nums[left] + nums[right];
            comparisons++;
            if (sum == target) break;
            if (sum < target) left++;
            else right--;
        }
        System.out.println("pair " + Arrays.toString(new int[]{left, right}) + " after " + comparisons + " comparisons");
    }
}
