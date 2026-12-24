public class MaxValue {
    static int lowerBound(int[] nums, int x) {
        int lo = 0, hi = nums.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] >= x) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    static int upperBound(int[] nums, int x) {
        int lo = 0, hi = nums.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] > x) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    public static void main(String[] args) {
        int[] nums = {5, Integer.MAX_VALUE, Integer.MAX_VALUE};
        int target = Integer.MAX_VALUE;
        System.out.println("target + 1 = " + (target + 1));
        System.out.println("last via lowerBound(target + 1) - 1: " + (lowerBound(nums, target + 1) - 1));
        System.out.println("last via upperBound(target) - 1:     " + (upperBound(nums, target) - 1));
    }
}
