import java.util.*;

// Lesson 12.4 · Fix the bug: the mean of the two tops overflows before the division.
public class MedianOverflow {
    public static void main(String[] args) {
        int[] fares = {2_000_000_000, 2_100_000_000};           // paise: two very large refunds
        PriorityQueue<Integer> low = new PriorityQueue<>(Comparator.reverseOrder());
        PriorityQueue<Integer> high = new PriorityQueue<>();
        for (int x : fares) {
            low.offer(x);
            high.offer(low.poll());
            if (high.size() > low.size()) low.offer(high.poll());
        }
        System.out.println("int sum:  " + (low.peek() + high.peek()) / 2.0);
        System.out.println("long sum: " + ((long) low.peek() + high.peek()) / 2.0);
    }
}
