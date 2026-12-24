import java.util.*;

public class CompressBug {
    // Platform bookings as half-open intervals [start, end) in minutes since midnight.
    static final long[][] BOOKINGS = {{100, 400}, {400, 700}, {250, 400}};

    static int maxOverlap(boolean endInclusive) {
        long[] xs = Arrays.stream(BOOKINGS).flatMapToLong(Arrays::stream).sorted().distinct().toArray();
        int[] diff = new int[xs.length + 1];                   // cell j stands for [xs[j], xs[j + 1])
        for (long[] b : BOOKINGS) {
            int from = Arrays.binarySearch(xs, b[0]);
            int to = Arrays.binarySearch(xs, b[1]) - (endInclusive ? 0 : 1);   // the last cell covered
            diff[from]++;
            diff[to + 1]--;
        }
        int best = 0, running = 0;
        for (int j = 0; j < xs.length; j++) best = Math.max(best, running += diff[j]);
        return best;
    }

    public static void main(String[] args) {
        System.out.println("coordinates: " + Arrays.toString(Arrays.stream(BOOKINGS).flatMapToLong(Arrays::stream).sorted().distinct().toArray()));
        System.out.println("end treated as inclusive: max overlap " + maxOverlap(true));
        System.out.println("end excluded (half-open): max overlap " + maxOverlap(false));
    }
}
