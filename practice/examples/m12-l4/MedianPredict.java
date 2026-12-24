import java.util.*;

// Lesson 12.4 · Try it: the running median of 5, 15, 1 and 3 with two heaps.
public class MedianPredict {
    public static void main(String[] args) {
        PriorityQueue<Integer> low = new PriorityQueue<>(Comparator.reverseOrder());
        PriorityQueue<Integer> high = new PriorityQueue<>();
        List<Double> medians = new ArrayList<>();
        for (int x : new int[]{5, 15, 1, 3}) {
            low.offer(x);
            high.offer(low.poll());
            if (high.size() > low.size()) low.offer(high.poll());
            medians.add(low.size() > high.size() ? low.peek() : (low.peek() + high.peek()) / 2.0);
        }
        System.out.println(medians);
    }
}
