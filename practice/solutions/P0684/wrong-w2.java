// Wrong version w2 of P0684: Treating "both ends seen before" as "connected" (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] findRedundantConnection(int[][] edges) {
        Set<Integer> seen = new HashSet<>();
        for (int[] e : edges) {
            if (seen.contains(e[0]) && seen.contains(e[1])) return e;   // seen is not the same as connected
            seen.add(e[0]);
            seen.add(e[1]);
        }
        return new int[0];
    }
}
