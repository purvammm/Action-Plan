import java.util.*;

// Lesson 17.2, Go deeper: two skip rules for orderings with repeated values. Both build every
// distinct ordering exactly once; they differ in where they cut the tree.
public class TwoSkipRules {
    static long calls;

    static void arrange(int[] a, boolean[] used, List<Integer> path, List<List<Integer>> out, boolean earlierFree) {
        calls++;
        if (path.size() == a.length) {
            out.add(new ArrayList<>(path));
            return;
        }
        for (int i = 0; i < a.length; i++) {
            if (used[i]) continue;
            boolean copy = i > 0 && a[i] == a[i - 1];
            if (copy && (earlierFree ? !used[i - 1] : used[i - 1])) continue;
            used[i] = true;
            path.add(a[i]);
            arrange(a, used, path, out, earlierFree);
            path.remove(path.size() - 1);
            used[i] = false;
        }
    }

    public static void main(String[] args) {
        int[][] inputs = {{1, 1, 2}, {1, 1, 1, 2, 2}, {1, 1, 2, 2, 3, 3}, {1, 1, 1, 1, 1, 1}};
        for (int[] a : inputs) {
            for (boolean earlierFree : new boolean[]{true, false}) {
                List<List<Integer>> out = new ArrayList<>();
                calls = 0;
                arrange(a, new boolean[a.length], new ArrayList<>(), out, earlierFree);
                System.out.printf("%-20s %-13s %3d orders (%d distinct), %3d calls%n", Arrays.toString(a),
                        earlierFree ? "!used[i - 1]" : "used[i - 1]", out.size(), new HashSet<>(out).size(), calls);
            }
        }
    }
}
