import java.util.HashSet;
import java.util.Set;

// Lesson from my bug: LeetCode 34, the search for the first position of the target, with the
// midpoint line exactly as it was typed in the 90-day guide. Each row is one loop iteration:
// the bounds before the line, what the line does, the comparison and the new bounds. The
// replay stops when the loop reaches a state it has already been in, because from then on it
// can only repeat itself.
public class MidpointBug {
    static int buggy(int[] nums, int target) {
        int left = 0, right = nums.length - 1, found = -1;
        Set<String> seen = new HashSet<>();
        while (left <= right) {
            String state = "left=" + left + " right=" + right + " found=" + found;
            if (!seen.add(state)) {
                System.out.println("  " + state + "  <- seen before: the loop never ends");
                return -2;                                  // only the replay stops here
            }
            int before = left;
            int mid = left = (right - left) / 2;            // the line from the attempt
            System.out.print("  " + state + "  mid=" + mid + (before != left ? " (left overwritten " + before + " -> " + left + ")" : " (left=" + left + ")"));
            found = step(nums, target, mid, found);
            if (nums[mid] == target) right = mid - 1;
            else if (nums[mid] < target) left = mid + 1;
            else right = mid - 1;
            System.out.println("  -> left=" + left + " right=" + right);
        }
        return found;
    }

    static int fixed(int[] nums, int target) {
        int left = 0, right = nums.length - 1, found = -1;
        while (left <= right) {
            String state = "left=" + left + " right=" + right + " found=" + found;
            int mid = left + (right - left) / 2;            // the fix: an offset added to left
            System.out.print("  " + state + "  mid=" + mid);
            found = step(nums, target, mid, found);
            if (nums[mid] == target) right = mid - 1;
            else if (nums[mid] < target) left = mid + 1;
            else right = mid - 1;
            System.out.println("  -> left=" + left + " right=" + right);
        }
        return found;
    }

    // Prints the comparison and records a match (the search keeps going left for the first one).
    static int step(int[] nums, int target, int mid, int found) {
        String cmp = nums[mid] == target ? "==" : nums[mid] < target ? "<" : ">";
        System.out.print("  nums[" + mid + "]=" + nums[mid] + " " + cmp + " " + target);
        return nums[mid] == target ? mid : found;
    }

    public static void main(String[] args) {
        int[] nums = {1, 3, 5, 7};
        for (int target : new int[]{7, 1, 3}) {
            System.out.println("target " + target + ", buggy:");
            int b = buggy(nums, target);
            System.out.println("  returns " + (b == -2 ? "nothing (stopped by the replay)" : String.valueOf(b)));
            System.out.println("target " + target + ", fixed:");
            System.out.println("  returns " + fixed(nums, target));
        }
    }
}
