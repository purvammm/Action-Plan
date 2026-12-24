// Mirror of the array/interval-schedule engine (src/app/widgets/array.js): the fewest intervals to
// remove so that the rest do not overlap (LeetCode 435), as in the reference solution of P0435:
// sort a copy by end and keep every interval that starts at or after the end of the last kept
// one (touching intervals may both stay). end starts below every start.
// Check: node tools/verify-widgets.mjs --only array/interval-schedule
import java.util.*;

class IntervalSchedule {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> eraseOverlapIntervals(in.intRows("intervals")));
    }

    // @code-start
    static int eraseOverlapIntervals(int[][] intervals) {
        int[][] byEnd = intervals.clone();
        Steps.after("Copy the intervals", "byEnd", byEnd); // @step
        Arrays.sort(byEnd, Comparator.comparingInt(iv -> iv[1]));
        Steps.after("Sort by end", "byEnd", byEnd); // @step
        int end = Integer.MIN_VALUE;
        int kept = 0, removed = 0;
        Steps.after("Start with nothing kept", "end", end, "kept", kept, "removed", removed); // @step
        for (int i = 0; i < byEnd.length; i++) {
            if (byEnd[i][0] >= end) {
                kept++;
                end = byEnd[i][1];
                Steps.after("Keep or remove the next interval", "i", i, "end", end, "kept", kept, "removed", removed); // @step
            } else {
                removed++;
                Steps.after("Keep or remove the next interval", "i", i, "end", end, "kept", kept, "removed", removed); // @step
            }
        }
        Steps.before("Return the number removed", "end", end, "kept", kept, "removed", removed); // @step
        return removed;
    }
    // @code-end
}
