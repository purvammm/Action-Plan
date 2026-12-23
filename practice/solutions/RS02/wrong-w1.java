// Wrong version w1 of RS02: Comparing Long objects with == (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public long firstRepeatedPnr(List<Long> pnrs) {
        for (int j = 0; j < pnrs.size(); j++) {
            for (int i = 0; i < j; i++) {
                if (pnrs.get(i) == pnrs.get(j)) return pnrs.get(j);   // compares two Long references
            }
        }
        return -1;
    }
}
