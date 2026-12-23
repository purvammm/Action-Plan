// Wrong version w4 of RS02: Casting PNRs to int (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public long firstRepeatedPnr(List<Long> pnrs) {
        Set<Integer> seen = new HashSet<>();
        for (long pnr : pnrs) {
            if (!seen.add((int) pnr)) return pnr;   // keeps only the low 32 bits
        }
        return -1;
    }
}
