import java.util.*;

// Lesson 21.2 · Try it: Jump Game II by levels, against "always take the longest jump".
public class JumpLevels {
    static int levels(int[] nums) {
        int jumps = 0, end = 0, reach = 0;
        for (int i = 0; i < nums.length - 1; i++) {
            reach = Math.max(reach, i + nums[i]);
            if (i == end) {
                if (reach == end) return -1;
                jumps++;
                end = reach;
            }
        }
        return jumps;
    }

    public static void main(String[] args) {
        int[] nums = {3, 1, 5, 1, 1, 1, 1, 1};
        System.out.println("levels: " + levels(nums) + " jumps");
        List<Integer> path = new ArrayList<>(List.of(0));
        int i = 0;
        while (i < nums.length - 1) {
            i = Math.min(nums.length - 1, i + nums[i]);   // the longest jump from here
            path.add(i);
        }
        StringBuilder sb = new StringBuilder();
        for (int p : path) sb.append(sb.isEmpty() ? "" : " -> ").append(p);
        System.out.println("longest jump first: " + (path.size() - 1) + " jumps (" + sb + ")");
    }
}
