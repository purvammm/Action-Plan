import java.util.*;

class Brute {
    // For each position j, scan every earlier position with equals: O(n^2), obviously correct.
    public long firstRepeatedPnr(List<Long> pnrs) {
        for (int j = 0; j < pnrs.size(); j++) {
            for (int i = 0; i < j; i++) {
                if (pnrs.get(i).equals(pnrs.get(j))) return pnrs.get(j);
            }
        }
        return -1;
    }
}
