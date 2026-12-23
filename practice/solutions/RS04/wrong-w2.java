// Wrong version w2 of RS04: Joining the codes into one string (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public long countReturnPairs(String[][] journeys) {
        Map<String, Integer> seen = new HashMap<>();
        long pairs = 0;
        for (String[] b : journeys) {
            pairs += seen.getOrDefault(b[1] + b[0], 0);
            seen.merge(b[0] + b[1], 1, Integer::sum);
        }
        return pairs;
    }
}
