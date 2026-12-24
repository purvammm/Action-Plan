import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Comparator;

// Lesson 11.4: two more monotonic-stack applications on Rail Saathi data.
// 1. Convoys (LeetCode 853's idea): trains on a single line run to the terminus at km 120 and
//    cannot overtake; a train that catches a slower one ahead runs behind it as one convoy.
// 2. Sales span (LeetCode 901's idea): for each day, how many consecutive days up to and
//    including today sold no more tickets than today. Answered online, one day at a time.
public class ConvoySpan {
    static int convoys(int terminus, int[] km, int[] speed, boolean show) {
        Integer[] order = new Integer[km.length];
        for (int i = 0; i < km.length; i++) order[i] = i;
        Arrays.sort(order, Comparator.comparingInt((Integer i) -> km[i]).reversed());   // nearest the terminus first
        // Invariant: arrival holds the arrival time of every convoy formed so far, front convoy at the
        // bottom; times increase upwards, because a convoy that would arrive earlier has merged.
        ArrayDeque<Double> arrival = new ArrayDeque<>();
        for (int i : order) {
            double alone = (double) (terminus - km[i]) / speed[i];   // cast first: int division drops the fraction
            boolean joins = !arrival.isEmpty() && alone <= arrival.peek();
            if (!joins) arrival.push(alone);                          // too slow to catch the convoy ahead
            if (show) System.out.printf("  train at km %3d, speed %d: alone it arrives at %5.2f -> %s%n",
                    km[i], speed[i], alone, joins ? "joins the convoy ahead" : "starts a new convoy");
        }
        return arrival.size();
    }

    // Invariant: the stack holds (sales, span) pairs whose sales strictly decrease from the bottom to
    // the top; each pair stands for itself and the span - 1 days it swallowed.
    static final class SalesSpan {
        private final ArrayDeque<int[]> stack = new ArrayDeque<>();

        int next(int sales) {
            int span = 1;
            while (!stack.isEmpty() && stack.peek()[0] <= sales) span += stack.pop()[1];
            stack.push(new int[]{sales, span});
            return span;
        }
    }

    public static void main(String[] args) {
        int[] km = {10, 40, 0, 70, 95, 60}, speed = {2, 1, 3, 2, 1, 1};
        System.out.println("Convoys to the terminus at km 120:");
        System.out.println("  " + convoys(120, km, speed, true) + " convoys arrive");

        int[] sales = {310, 280, 290, 340, 300, 300, 360};
        SalesSpan span = new SalesSpan();
        StringBuilder out = new StringBuilder();
        for (int s : sales) out.append(span.next(s)).append(' ');
        System.out.println("Sales " + Arrays.toString(sales));
        System.out.println("  spans " + out.toString().trim());
    }
}
