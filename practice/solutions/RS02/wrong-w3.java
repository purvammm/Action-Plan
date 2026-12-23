// Wrong version w3 of RS02: The PNR that was booked first (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public long firstRepeatedPnr(List<Long> pnrs) {
        Map<Long, Integer> count = new HashMap<>();
        for (long pnr : pnrs) count.merge(pnr, 1, Integer::sum);
        for (long pnr : pnrs) {
            if (count.get(pnr) > 1) return pnr;       // the first PNR that repeats somewhere later
        }
        return -1;
    }
}
