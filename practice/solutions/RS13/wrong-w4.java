// Wrong version w4 of RS13: Scanning outward from s, seat by seat (generated from the reference by tools/run-java.mjs)
import java.util.*;

class SeatMap {
    private final int n;
    private final Set<Integer> booked = new HashSet<>();

    public SeatMap(int n) {
        this.n = n;
    }

    public boolean book(int s) {
        return booked.add(s);
    }

    public boolean cancel(int s) {
        return booked.remove(s);
    }

    public int nearestFree(int s) {
        for (int d = 0; s - d >= 1 || s + d <= n; d++) {   // distance d, the smaller seat first
            if (s - d >= 1 && !booked.contains(s - d)) return s - d;
            if (s + d <= n && !booked.contains(s + d)) return s + d;
        }
        return -1;
    }
}
