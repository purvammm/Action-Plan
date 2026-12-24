// FbContract2.java · find-the-bug item fb-contract-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbContract2.java
import java.util.*;
import java.util.concurrent.Callable;

public class FbContract2 {
    static class Buggy {
        // @code-start
        // Blocks are closed intervals [start, end]: blocks that overlap or touch become one block.
        static List<int[]> merge(int[][] blocks) {
            int[][] b = blocks.clone();
            Arrays.sort(b, Comparator.comparingInt(x -> x[0]));
            List<int[]> out = new ArrayList<>();
            for (int[] cur : b) {
                int[] last = out.isEmpty() ? null : out.get(out.size() - 1);
                if (last != null && cur[0] < last[1]) last[1] = Math.max(last[1], cur[1]); // @bug
                else out.add(new int[]{cur[0], cur[1]});
            }
            return out;
        }
        // @code-end
    }

    static class Fixed {
        static List<int[]> merge(int[][] blocks) {
            int[][] b = blocks.clone();
            Arrays.sort(b, Comparator.comparingInt(x -> x[0]));
            List<int[]> out = new ArrayList<>();
            for (int[] cur : b) {
                int[] last = out.isEmpty() ? null : out.get(out.size() - 1);
                if (last != null && cur[0] <= last[1]) last[1] = Math.max(last[1], cur[1]); // @fix
                else out.add(new int[]{cur[0], cur[1]});
            }
            return out;
        }
    }

    static String show(List<int[]> list) {
        StringJoiner sj = new StringJoiner(", ", "[", "]");
        for (int[] x : list) sj.add(Arrays.toString(x));
        return sj.toString();
    }

    static String attempt(Callable<?> task) {
        try {
            return String.valueOf(task.call());
        } catch (NullPointerException e) {
            return "NullPointerException";
        } catch (Throwable e) {
            return e.getClass().getSimpleName() + (e.getMessage() == null ? "" : ": " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        int[][] blocks = {{3, 5}, {1, 3}, {7, 8}};
        System.out.println("input: merge([[3, 5], [1, 3], [7, 8]])");
        System.out.println("expected: " + attempt(() -> show(Fixed.merge(blocks))));
        System.out.println("observed: " + attempt(() -> show(Buggy.merge(blocks))));
    }
}
