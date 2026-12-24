public class PeakBounds {
    static int peakBuggy(int[] nums) {
        int lo = 0, hi = nums.length;              // the line under test
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] > nums[mid + 1]) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    static int peakFixed(int[] nums) {
        int lo = 0, hi = nums.length - 1;          // the last index is a candidate, never mid
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] > nums[mid + 1]) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    public static void main(String[] args) {
        int[] rising = {10, 20, 30};
        System.out.println("fixed: " + peakFixed(rising));
        try {
            System.out.println("buggy: " + peakBuggy(rising));
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("buggy: " + e.getMessage());
        }
    }
}
