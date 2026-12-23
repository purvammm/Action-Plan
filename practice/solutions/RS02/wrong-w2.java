// Wrong version w2 of RS02: List.contains inside the loop (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public long firstRepeatedPnr(List<Long> pnrs) {
        List<Long> seen = new ArrayList<>();
        for (long pnr : pnrs) {
            if (seen.contains(pnr)) return pnr;     // a linear scan of everything seen so far
            seen.add(pnr);
        }
        return -1;
    }
}
