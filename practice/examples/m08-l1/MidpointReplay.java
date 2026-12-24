import java.util.*;

public class MidpointReplay {
    // Your search for the first position in LeetCode 34, with the midpoint line exactly as typed.
    // The loop body depends only on (left, right, found), so a repeated state means it never ends.
    static String findFirstBuggy(int[] nums, int target) {
        int left = 0, right = nums.length - 1, found = -1;
        Set<String> seen = new HashSet<>();
        StringBuilder states = new StringBuilder();
        while (left <= right) {
            String state = "(" + left + ", " + right + ")";
            states.append(state).append(' ');
            if (!seen.add(state + " found " + found)) return states + "-> state repeats: the loop never ends";
            int mid = left = (right - left) / 2;
            if (nums[mid] == target) {
                found = mid;
                right = mid - 1;
            } else if (nums[mid] < target) {
                left = mid + 1;
            } else {
                right = mid - 1;
            }
        }
        return states + "-> returns " + found;
    }

    // The same method with the fix: the midpoint is left plus half the width.
    static String findFirstFixed(int[] nums, int target) {
        int left = 0, right = nums.length - 1, found = -1;
        StringBuilder states = new StringBuilder();
        while (left <= right) {
            states.append("(").append(left).append(", ").append(right).append(") ");
            int mid = left + (right - left) / 2;
            if (nums[mid] == target) {
                found = mid;
                right = mid - 1;
            } else if (nums[mid] < target) {
                left = mid + 1;
            } else {
                right = mid - 1;
            }
        }
        return states + "-> returns " + found;
    }

    public static void main(String[] args) {
        int[][] arrays = {{1, 3, 5, 7}, {5, 7, 7, 8, 8, 10}, {1, 3, 5, 7}, {1, 3, 5, 7}};
        int[] targets = {7, 8, 1, 3};
        for (int k = 0; k < targets.length; k++) {
            System.out.println(Arrays.toString(arrays[k]) + ", target " + targets[k]);
            System.out.println("  buggy: " + findFirstBuggy(arrays[k], targets[k]));
            System.out.println("  fixed: " + findFirstFixed(arrays[k], targets[k]));
        }
    }
}
