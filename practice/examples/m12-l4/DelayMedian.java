import java.util.*;

// Lesson 12.4 · Two heaps: the median delay at Bhopal after every train report.
public class DelayMedian {
    public static void main(String[] args) {
        int[] delays = {12, 4, 30, 7, 18, 25, 3, 7};                // minutes late, in report order
        List<Double> medians = runningMedians(delays);
        System.out.println("delays:  " + Arrays.toString(delays));
        System.out.println("medians: " + medians);

        Random rnd = new Random(295);                              // check against sorting every prefix
        boolean agree = true;
        for (int trial = 0; trial < 300; trial++) {
            int[] v = new int[1 + rnd.nextInt(30)];
            for (int i = 0; i < v.length; i++) v[i] = rnd.nextInt(41) - 20;
            agree &= runningMedians(v).equals(slowMedians(v));
        }
        System.out.println("agrees with sorting each prefix on 300 random inputs: " + agree);
    }

    static List<Double> runningMedians(int[] values) {
        PriorityQueue<Integer> low = new PriorityQueue<>(Comparator.reverseOrder());   // smaller half, largest on top
        PriorityQueue<Integer> high = new PriorityQueue<>();                           // larger half, smallest on top
        List<Double> out = new ArrayList<>();
        for (int x : values) {
            // Invariant: every value in low <= every value in high, and low.size() is high.size() or one more.
            low.offer(x);
            high.offer(low.poll());                               // the largest of the smaller half moves up
            if (high.size() > low.size()) low.offer(high.poll()); // rebalance
            out.add(low.size() > high.size() ? low.peek() : (low.peek() + high.peek()) / 2.0);
        }
        return out;
    }

    static List<Double> slowMedians(int[] values) {
        List<Double> out = new ArrayList<>();
        for (int len = 1; len <= values.length; len++) {
            int[] prefix = Arrays.copyOf(values, len);
            Arrays.sort(prefix);
            out.add(len % 2 == 1 ? prefix[len / 2] : (prefix[len / 2 - 1] + prefix[len / 2]) / 2.0);
        }
        return out;
    }
}
