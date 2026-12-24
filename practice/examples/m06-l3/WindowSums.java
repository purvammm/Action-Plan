// The "predict" task of lesson 6.3: every window sum of a fixed-size window.
public class WindowSums {
    public static void main(String[] args) {
        int[] nums = {6, 1, 4, 4, 2, 9};
        int k = 3;
        int sum = 0;
        StringBuilder seen = new StringBuilder();
        for (int i = 0; i < nums.length; i++) {
            sum += nums[i];                      // nums[i] enters
            if (i >= k) sum -= nums[i - k];      // nums[i - k] leaves
            if (i >= k - 1) seen.append(sum).append(' ');
        }
        System.out.println(seen.toString().trim());
    }
}
