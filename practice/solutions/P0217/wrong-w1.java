// Wrong version w1 of P0217: List.contains inside the loop (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean containsDuplicate(int[] nums) {
        List<Integer> seen = new ArrayList<>();
        for (int x : nums) {
            if (seen.contains(x)) return true;           // a linear scan hidden inside one call
            seen.add(x);
        }
        return false;
    }
}
