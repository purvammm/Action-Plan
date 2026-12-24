import java.util.Arrays;

public class Boundaries {
    // The first index with nums[i] >= x (nums.length if none).
    static int lowerBound(int[] nums, int x) {
        int lo = 0, hi = nums.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] >= x) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    // The first index with nums[i] > x (nums.length if none): the same loop with > instead of >=.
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
        // Fares (in rupees) of the tickets sold today on one Rail Saathi route, sorted.
        int[] fares = {120, 150, 150, 150, 200, 240, 240, 310, 310, 310, 450};
        System.out.println("fares = " + Arrays.toString(fares));

        int lb = lowerBound(fares, 150), ub = upperBound(fares, 150);
        System.out.println("150: lowerBound " + lb + ", upperBound " + ub + ", first " + lb + ", last " + (ub - 1) + ", count " + (ub - lb));

        int lb175 = lowerBound(fares, 175), ub175 = upperBound(fares, 175);
        System.out.println("175: lowerBound " + lb175 + ", upperBound " + ub175 + ", count " + (ub175 - lb175) + " (insert at " + lb175 + " to keep the list sorted)");
        int r = java.util.Arrays.binarySearch(fares, 175);
        System.out.println("Arrays.binarySearch(fares, 175) = " + r + ", so the insertion point is -(r + 1) = " + (-(r + 1)));

        System.out.println("tickets from 150 to 310 inclusive: " + (upperBound(fares, 310) - lowerBound(fares, 150)));
        System.out.println("tickets cheaper than 200: " + lowerBound(fares, 200));

        int next = upperBound(fares, 240);
        System.out.println("cheapest fare above 240: " + (next < fares.length ? fares[next] : "none"));
        int prev = upperBound(fares, 300) - 1;
        System.out.println("dearest fare at most 300: " + (prev >= 0 ? fares[prev] : "none"));
        int below = lowerBound(fares, 100) - 1;
        System.out.println("dearest fare below 100: " + (below >= 0 ? fares[below] : "none (index " + below + ")"));
        System.out.println("450: last " + (upperBound(fares, 450) - 1) + "; 500: lowerBound " + lowerBound(fares, 500) + " = n");
    }
}
