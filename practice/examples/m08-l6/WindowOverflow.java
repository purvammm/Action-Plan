import java.util.*;

public class WindowOverflow {
    // The window search with int arithmetic: x - t can overflow.
    static boolean nearbyInt(int[] nums, int k, int t) {
        TreeSet<Integer> window = new TreeSet<>();
        for (int i = 0; i < nums.length; i++) {
            int x = nums[i];
            Integer c = window.ceiling(x - t);
            if (c != null && c <= x + t) return true;
            window.add(x);
            if (i >= k) window.remove(nums[i - k]);
        }
        return false;
    }

    static boolean nearbyLong(int[] nums, int k, long t) {
        TreeSet<Long> window = new TreeSet<>();
        for (int i = 0; i < nums.length; i++) {
            long x = nums[i];
            Long c = window.ceiling(x - t);
            if (c != null && c <= x + t) return true;
            window.add(x);
            if (i >= k) window.remove((long) nums[i - k]);
        }
        return false;
    }

    public static void main(String[] args) {
        int[] nums = {-2147483647, -2147483648};
        System.out.println("int arithmetic: " + nearbyInt(nums, 1, 1) + ", long arithmetic: " + nearbyLong(nums, 1, 1));
        TreeSet<Long> window = new TreeSet<>(List.of(5L, 9L));
        try {
            window.remove(5);                 // an int, boxed to Integer, into a set of Long
        } catch (ClassCastException e) {
            System.out.println("window.remove(5) on a TreeSet<Long> throws ClassCastException");
        }
    }
}
