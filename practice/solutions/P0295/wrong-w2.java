// Wrong version w2 of P0295: Routing by value without rebalancing (generated from the reference by tools/run-java.mjs)
import java.util.*;

class MedianFinder {
    // Invariant: every number in low is <= every number in high, and low holds as many numbers
    // as high or one more. So the median is low's top, or the mean of the two tops.
    private final PriorityQueue<Integer> low = new PriorityQueue<>(Comparator.reverseOrder());   // smaller half, largest on top
    private final PriorityQueue<Integer> high = new PriorityQueue<>();                           // larger half, smallest on top

    public MedianFinder() {
    }

    public void addNum(int num) {
        if (low.isEmpty() || num <= low.peek()) low.offer(num);   // routed by value only
        else high.offer(num);
    }

    public double findMedian() {
        if (low.size() > high.size()) return low.peek();
        return (low.peek() + high.peek()) / 2.0;
    }

}
