// Wrong version w4 of P2406: First fit over a list of groups (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int minGroups(int[][] intervals) {
        int[][] byStart = intervals.clone();
        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));
        List<Integer> lastEnd = new ArrayList<>();          // end of the last interval in each group
        for (int[] iv : byStart) {
            boolean placed = false;
            for (int g = 0; g < lastEnd.size() && !placed; g++) {   // O(groups) per interval
                if (lastEnd.get(g) < iv[0]) { lastEnd.set(g, iv[1]); placed = true; }
            }
            if (!placed) lastEnd.add(iv[1]);
        }
        return lastEnd.size();
    }
}
