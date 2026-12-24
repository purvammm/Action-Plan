// Mirror of the array/merge-intervals engine (src/app/widgets/array.js): merge overlapping closed
// intervals (LeetCode 56), as in the reference solution of P0056: sort a copy by start, then
// either extend the last merged interval (Math.max, because the next one may lie inside it) or
// start a new one. byStart and merged are recorded as lists of [start, end].
// Check: node tools/verify-widgets.mjs --only array/merge-intervals
import java.util.*;

class MergeIntervals {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> merge(in.intRows("intervals")));
    }

    // @code-start
    static int[][] merge(int[][] intervals) {
        int[][] byStart = intervals.clone();
        Steps.after("Copy the intervals", "byStart", byStart); // @step
        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));
        Steps.after("Sort by start", "byStart", byStart); // @step
        List<int[]> merged = new ArrayList<>();
        for (int i = 0; i < byStart.length; i++) {
            int[] cur = byStart[i];
            if (!merged.isEmpty() && cur[0] <= merged.getLast()[1]) {
                int[] last = merged.getLast();
                last[1] = Math.max(last[1], cur[1]);
                Steps.after("Extend the last interval or start a new one", "i", i, "cur", cur, "merged", merged); // @step
            } else {
                merged.add(new int[]{cur[0], cur[1]});
                Steps.after("Extend the last interval or start a new one", "i", i, "cur", cur, "merged", merged); // @step
            }
        }
        Steps.before("Return the merged intervals", "merged", merged); // @step
        return merged.toArray(new int[0][]);
    }
    // @code-end
}
