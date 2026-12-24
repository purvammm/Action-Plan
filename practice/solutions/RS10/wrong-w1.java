// Wrong version w1 of RS10: Everyone on the waitlist from the start (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] confirmationOrder(int[][] passengers, int[] cancellations) {
        int[][] byBooking = passengers.clone();                      // sorted copies; the inputs stay as given
        Arrays.sort(byBooking, Comparator.comparingInt(p -> p[2]));
        int[] seats = cancellations.clone();
        Arrays.sort(seats);
        // Best first: seniors (1) before others (0), then the earlier booking, then the smaller id.
        // reversed() applies only to the key before it, so it must come before the tie-breaks.
        Comparator<int[]> priority = Comparator.comparingInt((int[] p) -> p[1]).reversed()
                .thenComparingInt(p -> p[2])
                .thenComparingInt(p -> p[0]);
        PriorityQueue<int[]> waiting = new PriorityQueue<>(priority);
        int[] confirmed = new int[Math.min(passengers.length, seats.length)];
        int count = 0, next = 0;
        // Invariant: when the seat freed at minute `time` is handed out, waiting holds exactly the
        // passengers who booked at or before `time` and are not confirmed yet.
        for (int time : seats) {
            while (next < byBooking.length) waiting.offer(byBooking[next++]);          // booking times ignored
            if (!waiting.isEmpty()) confirmed[count++] = waiting.poll()[0];   // nobody waiting: the seat is released
        }
        return Arrays.copyOf(confirmed, count);
    }
}
