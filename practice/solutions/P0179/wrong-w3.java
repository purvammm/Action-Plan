// Wrong version w3 of P0179: Subtracting in the comparator (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public String largestNumber(int[] nums) {
        String[] parts = new String[nums.length];
        for (int i = 0; i < nums.length; i++) parts[i] = String.valueOf(nums[i]);
        // Order: a goes before b when a + b is the larger concatenation. Both concatenations have
        // the same length, so comparing them as strings compares them as numbers.
        Arrays.sort(parts, (a, b) -> (int) (Long.parseLong(b + a) - Long.parseLong(a + b)));
        if (parts[0].equals("0")) return "0";        // the best first part is 0, so every part is 0
        StringBuilder out = new StringBuilder();
        // Invariant: after the sort, every adjacent pair satisfies parts[i] + parts[i + 1] >= parts[i + 1] + parts[i].
        for (int i = 0; i < parts.length; i++) {
            out.append(parts[i]);
        }
        return out.toString();
    }
}
