// Wrong version w4 of P0295: Sorting on every findMedian (generated from the reference by tools/run-java.mjs)
import java.util.*;

class MedianFinder {
    private final List<Integer> values = new ArrayList<>();

    public MedianFinder() {
    }

    public void addNum(int num) {
        values.add(num);
    }

    public double findMedian() {
        int[] sorted = new int[values.size()];
        for (int i = 0; i < sorted.length; i++) sorted[i] = values.get(i);
        Arrays.sort(sorted);                                   // O(m log m) on every query
        int m = sorted.length;
        return m % 2 == 1 ? sorted[m / 2] : (sorted[m / 2 - 1] + sorted[m / 2]) / 2.0;
    }
}
