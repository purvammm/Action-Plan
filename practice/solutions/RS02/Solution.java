import java.util.*;

class Solution {
    public long firstRepeatedPnr(List<Long> pnrs) {
        // Invariant: before position j is read, seen holds exactly the distinct PNRs of pnrs[0..j).
        Set<Long> seen = new HashSet<>();
        int j = 0; // @trace
        for (long pnr : pnrs) {                       // unbox once: compare long values, never Long references
            Trace.row("j", j++, "pnr", pnr, "seen before?", seen.contains(pnr), "seen (before this step)", new TreeSet<>(seen)); // @trace
            if (!seen.add(pnr)) return pnr;           // add returns false when pnr is already in the set
        }
        return -1;
    }
}
