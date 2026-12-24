import java.util.*;

class Brute {
    // Keeps every accepted booking in a list and compares a new one with all of them.
    private final List<int[]> booked = new ArrayList<>();

    public boolean book(int startTime, int endTime) {
        for (int[] b : booked) if (b[0] < endTime && startTime < b[1]) return false;   // half-open overlap
        booked.add(new int[]{startTime, endTime});
        return true;
    }
}
