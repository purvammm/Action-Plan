// Wrong version w2 of RS25: Counting the codes that differ, ignoring the order (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int minEdits(String[] oldStops, String[] newStops) {
        Map<String, Integer> balance = new HashMap<>();          // +1 for each old stop, -1 for each new one
        for (String s : oldStops) balance.merge(s, 1, Integer::sum);
        for (String s : newStops) balance.merge(s, -1, Integer::sum);
        int edits = 0;
        for (int c : balance.values()) edits += Math.abs(c);     // the stops that one side has and the other lacks
        return edits;
    }
}
