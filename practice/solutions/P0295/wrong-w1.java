// Wrong version w1 of P0295: Integer division for the mean (generated from the reference by tools/run-java.mjs)
import java.util.*;

class MedianFinder {
    // Invariant: every number in low is <= every number in high, and low holds as many numbers
    // as high or one more. So the median is low's top, or the mean of the two tops.
    private final PriorityQueue<Integer> low = new PriorityQueue<>(Comparator.reverseOrder());   // smaller half, largest on top
    private final PriorityQueue<Integer> high = new PriorityQueue<>();                           // larger half, smallest on top

    public MedianFinder() {
    }

    public void addNum(int num) {
        low.offer(num);
        high.offer(low.poll());                                  // the largest of the smaller half moves up
        if (high.size() > low.size()) low.offer(high.poll());   // keep low at least as big as high
    }

    public double findMedian() {
        if (low.size() > high.size()) return low.peek();
        return (low.peek() + high.peek()) / 2;          // int division
    }

}
