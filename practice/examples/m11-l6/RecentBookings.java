import java.util.ArrayDeque;
import java.util.StringJoiner;

// Lesson 11.6: a queue as a time window. Booking requests reach a Rail Saathi counter at increasing
// times (in seconds). For each request, how many requests arrived in the last 60 seconds, that is,
// at a time in [t - 60, t]? (LeetCode 933's idea, the core of a rate limiter.)
public class RecentBookings {
    // Invariant: the queue holds, oldest first, exactly the request times in [t - 60, t].
    static final class RecentCounter {
        private final ArrayDeque<Integer> times = new ArrayDeque<>();

        int request(int t) {
            times.offer(t);                                        // the newest joins at the back
            while (times.peek() < t - 60) times.poll();            // the oldest leave from the front
            return times.size();
        }
    }

    public static void main(String[] args) {
        int[] arrivals = {1, 20, 45, 61, 62, 100, 121, 122, 180, 181};
        RecentCounter counter = new RecentCounter();
        StringJoiner counts = new StringJoiner(" ");
        for (int t : arrivals) counts.add(String.valueOf(counter.request(t)));
        System.out.println("arrivals  " + java.util.Arrays.toString(arrivals));
        System.out.println("last 60 s " + counts);
        int limit = 3;
        RecentCounter gate = new RecentCounter();
        StringJoiner verdict = new StringJoiner(" ");
        for (int t : arrivals) verdict.add(gate.request(t) <= limit ? "ok" : "slow-down");
        System.out.println("limit " + limit + " per 60 s: " + verdict);
    }
}
