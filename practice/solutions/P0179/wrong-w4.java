// Wrong version w4 of P0179: Forgetting the all-zeros case (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public String largestNumber(int[] nums) {
        String[] parts = new String[nums.length];
        for (int i = 0; i < nums.length; i++) parts[i] = String.valueOf(nums[i]);
        // Order: a goes before b when a + b is the larger concatenation. Both concatenations have
        // the same length, so comparing them as strings compares them as numbers.
        Arrays.sort(parts, (a, b) -> (b + a).compareTo(a + b));
        StringBuilder out = new StringBuilder();
        // Invariant: after the sort, every adjacent pair satisfies parts[i] + parts[i + 1] >= parts[i + 1] + parts[i].
        for (int i = 0; i < parts.length; i++) {
            out.append(parts[i]);
        }
        return out.toString();
    }
}
