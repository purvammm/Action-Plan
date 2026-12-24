import java.util.*;

class Brute {
    // Keeps every number and sorts a copy for each median: O(m log m) per findMedian.
    private final List<Integer> values = new ArrayList<>();

    public void addNum(int num) {
        values.add(num);
    }

    public double findMedian() {
        List<Integer> sorted = new ArrayList<>(values);
        Collections.sort(sorted);
        int m = sorted.size();
        if (m % 2 == 1) return sorted.get(m / 2);
        return (sorted.get(m / 2 - 1) + sorted.get(m / 2)) / 2.0;
    }
}
