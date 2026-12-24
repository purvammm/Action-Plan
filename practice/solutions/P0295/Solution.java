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
        Trace.row("call", "addNum(" + num + ")", "low, largest first", sorted(low, true), "high, smallest first", sorted(high, false), "returns", null); // @trace
    }

    public double findMedian() {
        Trace.row("call", "findMedian()", "low, largest first", sorted(low, true), "high, smallest first", sorted(high, false), "returns", low.size() > high.size() ? (double) low.peek() : (low.peek() + high.peek()) / 2.0); // @trace
        if (low.size() > high.size()) return low.peek();
        return (low.peek() + high.peek()) / 2.0;
    }

    private static List<Integer> sorted(PriorityQueue<Integer> h, boolean desc) { List<Integer> s = new ArrayList<>(h); s.sort(desc ? Comparator.reverseOrder() : Comparator.naturalOrder()); return s; } // @trace
}
