import java.util.*;

class Solution {
    public int[][] merge(int[][] intervals) {
        int[][] byStart = intervals.clone();
        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));
        List<int[]> merged = new ArrayList<>();
        // Invariant: merged holds the union of the intervals seen so far as disjoint intervals
        // sorted by start, with a gap between neighbours; only the last one can still grow.
        for (int[] iv : byStart) {
            if (!merged.isEmpty() && iv[0] <= merged.getLast()[1]) {     // overlaps or touches the last one
                int[] last = merged.getLast();
                last[1] = Math.max(last[1], iv[1]);
                Trace.row("next by start", Arrays.toString(iv), "action", "extend the last interval", "merged so far", merged.stream().map(Arrays::toString).collect(java.util.stream.Collectors.joining(" "))); // @trace
            } else {
                merged.add(new int[]{iv[0], iv[1]});                      // a gap: start a new interval
                Trace.row("next by start", Arrays.toString(iv), "action", "start a new interval", "merged so far", merged.stream().map(Arrays::toString).collect(java.util.stream.Collectors.joining(" "))); // @trace
            }
        }
        return merged.toArray(new int[0][]);
    }
}
