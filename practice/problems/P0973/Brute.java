import java.util.*;

class Brute {
    // Sort a copy of all points by squared distance and keep the first k: O(n log n).
    public int[][] kClosest(int[][] points, int k) {
        int[][] copy = points.clone();
        Arrays.sort(copy, Comparator.comparingInt(p -> p[0] * p[0] + p[1] * p[1]));
        return Arrays.copyOf(copy, k);
    }
}
