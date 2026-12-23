import java.util.*;

class Solution {
    public boolean containsDuplicate(int[] nums) {
        // Invariant: before index i is processed, seen holds exactly the values of nums[0..i),
        // and they are all different.
        Set<Integer> seen = new HashSet<>();
        for (int i = 0; i < nums.length; i++) {
            boolean fresh = seen.add(nums[i]);           // one O(1) expected lookup-and-insert
            Trace.row("i", i, "nums[i]", nums[i], "new value", fresh, "seen", new TreeSet<>(seen)); // @trace
            if (!fresh) return true;                     // an equal value appeared earlier
        }
        return false;
    }
}
