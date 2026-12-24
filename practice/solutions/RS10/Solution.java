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
            int joinedFrom = next; // @trace
            while (next < byBooking.length && byBooking[next][2] <= time) waiting.offer(byBooking[next++]);
            Trace.row("seat freed at", time, "joined since last seat", Arrays.stream(byBooking, joinedFrom, next).map(p -> String.valueOf(p[0])).collect(java.util.stream.Collectors.joining(" ")), "waiting, best first", waiting.stream().sorted(priority).map(p -> p[0] + (p[1] == 1 ? " (senior, " : " (") + "booked " + p[2] + ")").collect(java.util.stream.Collectors.joining(", ")), "seat goes to", waiting.isEmpty() ? "nobody: released" : String.valueOf(waiting.peek()[0])); // @trace
            if (!waiting.isEmpty()) confirmed[count++] = waiting.poll()[0];   // nobody waiting: the seat is released
        }
        return Arrays.copyOf(confirmed, count);
    }
}
