// Wrong version w2 of P1207: Checking that the values are unique, not their counts (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean uniqueOccurrences(int[] arr) {
        Set<Integer> seen = new HashSet<>();
        for (int x : arr) if (!seen.add(x)) return false;     // asks whether any value repeats
        return true;
    }
}
