import java.util.Map;
import java.util.TreeMap;

public class FairShuffle {
    // Try every possible sequence of draws and count how often each order of [1, 2, 3] comes out.
    // bound(i) is the range of the draw at step i; swapFrom(i) is the position being filled.
    interface Bound { int at(int step); }

    static Map<String, Integer> outcomes(int n, int steps, Bound bound, boolean backwards) {
        Map<String, Integer> count = new TreeMap<>();
        int total = 1;
        for (int s = 0; s < steps; s++) total *= bound.at(s);
        for (int code = 0; code < total; code++) {
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = i + 1;
            int c = code;
            for (int s = 0; s < steps; s++) {
                int r = c % bound.at(s);                  // the draw at this step
                c /= bound.at(s);
                int i = backwards ? n - 1 - s : s;
                int t = a[i]; a[i] = a[r]; a[r] = t;
            }
            StringBuilder key = new StringBuilder();
            for (int x : a) key.append(x);
            count.merge(key.toString(), 1, Integer::sum);
        }
        return count;
    }

    public static void main(String[] args) {
        // Naive: swap position i with any position 0..n-1. 3^3 = 27 equally likely draw sequences.
        System.out.println("naive (nextInt(n)):          " + outcomes(3, 3, s -> 3, false));
        // Fisher-Yates: for i from n-1 down to 1, swap a[i] with a[nextInt(i + 1)]. 3 * 2 = 6 sequences.
        System.out.println("Fisher-Yates (nextInt(i+1)): " + outcomes(3, 2, s -> 3 - s, true));
        // One character off: nextInt(i) never leaves a[i] where it is (Sattolo's algorithm).
        System.out.println("nextInt(i) instead:          " + outcomes(3, 2, s -> 2 - s, true));

        // rand7 -> rand10. A pair of rand7 draws gives x uniform in 1..49.
        int[] folded = new int[11], rejected = new int[11];
        for (int x = 1; x <= 49; x++) {
            folded[(x - 1) % 10 + 1]++;                   // folding all 49 values: biased
            if (x <= 40) rejected[(x - 1) % 10 + 1]++;    // redraw when x > 40: 4 values per result
        }
        System.out.print("fold all 49 values:   ");
        for (int v = 1; v <= 10; v++) System.out.print(folded[v] + (v < 10 ? " " : "\n"));
        System.out.print("reject 41..49 first:  ");
        for (int v = 1; v <= 10; v++) System.out.print(rejected[v] + (v < 10 ? " " : "\n"));
        System.out.printf("expected rand7 calls per result: 2 * 49 / 40 = %.3f%n", 2 * 49 / 40.0);
    }
}
