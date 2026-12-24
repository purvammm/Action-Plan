import java.util.*;

public class KadaneCheck {
    // The Try it values: Kadane step by step, and the zero start on an all-negative week.
    public static void main(String[] args) {
        int[] x = {-2, 3, -1, 4, -6, 5};
        int cur = x[0], best = x[0];
        List<Integer> curs = new ArrayList<>(List.of(cur));
        for (int i = 1; i < x.length; i++) {
            cur = Math.max(x[i], cur + x[i]);
            best = Math.max(best, cur);
            curs.add(cur);
        }
        System.out.println("cur after each index: " + curs + ", best = " + best);

        int[] losses = {-4, -1, -3};
        int fromZero = 0, run = 0;
        for (int v : losses) {
            run = Math.max(0, run + v);                  // the classic "reset to 0" version
            fromZero = Math.max(fromZero, run);
        }
        int c = losses[0], b = losses[0];
        for (int i = 1; i < losses.length; i++) {
            c = Math.max(losses[i], c + losses[i]);
            b = Math.max(b, c);
        }
        System.out.println("all negative: start at 0 gives " + fromZero + ", start at nums[0] gives " + b);
    }
}
