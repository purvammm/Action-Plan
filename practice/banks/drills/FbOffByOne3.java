// FbOffByOne3.java · find-the-bug item fb-off-by-one-3 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbOffByOne3.java
import java.util.concurrent.Callable;

public class FbOffByOne3 {
    static class Buggy {
        // @code-start
        // Fenwick tree over days 1..n in tree[1..n] (tree.length is n + 1).
        static void add(long[] tree, int day, long x) {
            for (int i = day; i < tree.length - 1; i += i & -i) tree[i] += x; // @bug
        }

        static long total(long[] tree, int day) {   // the sum of days 1..day
            long s = 0;
            for (int i = day; i > 0; i -= i & -i) s += tree[i];
            return s;
        }
        // @code-end
    }

    static class Fixed {
        static void add(long[] tree, int day, long x) {
            for (int i = day; i < tree.length; i += i & -i) tree[i] += x; // @fix
        }

        static long total(long[] tree, int day) {
            long s = 0;
            for (int i = day; i > 0; i -= i & -i) s += tree[i];
            return s;
        }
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
        System.out.println("input: n = 8; add(tree, 3, 5); add(tree, 6, 2); total(tree, 8)");
        System.out.println("expected: " + attempt(() -> {
            long[] t = new long[9];
            Fixed.add(t, 3, 5);
            Fixed.add(t, 6, 2);
            return Fixed.total(t, 8);
        }));
        System.out.println("observed: " + attempt(() -> {
            long[] t = new long[9];
            Buggy.add(t, 3, 5);
            Buggy.add(t, 6, 2);
            return Buggy.total(t, 8);
        }));
    }
}
