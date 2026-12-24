import java.util.*;

// Lesson 13.1 · Try it: the merge loop with last[1] = cur[1] instead of Math.max.
public class OverwriteEnd {
    static int[][] merge(int[][] intervals, boolean overwrite) {
        int[][] byStart = intervals.clone();
        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));
        List<int[]> merged = new ArrayList<>();
        for (int[] cur : byStart) {
            if (!merged.isEmpty() && cur[0] <= merged.getLast()[1]) {
                int[] last = merged.getLast();
                last[1] = overwrite ? cur[1] : Math.max(last[1], cur[1]);
            } else {
                merged.add(new int[]{cur[0], cur[1]});
            }
        }
        return merged.toArray(new int[0][]);
    }

    public static void main(String[] args) {
        int[][] works = {{6, 8}, {1, 9}, {2, 4}, {10, 10}};
        System.out.println("Math.max:  " + Arrays.deepToString(merge(works, false)));
        System.out.println("overwrite: " + Arrays.deepToString(merge(works, true)));
    }
}
