import java.util.*;

// Lesson 13.3 · Sessions on the Rail Saathi booking app during the Tatkal hour. A session
// [login, logout) is open from its login minute up to, but not including, its logout minute.
// How many sessions are open at the busiest moment? The answer sizes the pool of app servers.
public class PeakSessions {
    // Turn each interval into a +1 event at its start and a -1 event at its end, sort by time, and
    // keep a running sum. endsFirst decides the order of a -1 and a +1 at the same minute.
    static int peak(int[][] sessions, boolean endsFirst, boolean closed) {
        int n = sessions.length;
        int[][] events = new int[2 * n][];
        for (int i = 0; i < n; i++) {
            events[2 * i] = new int[]{sessions[i][0], +1};
            events[2 * i + 1] = new int[]{closed ? sessions[i][1] + 1 : sessions[i][1], -1};
        }
        Comparator<int[]> byTime = Comparator.comparingInt(e -> e[0]);
        Arrays.sort(events, endsFirst ? byTime.thenComparingInt(e -> e[1]) : byTime.thenComparingInt(e -> -e[1]));
        int active = 0, best = 0;
        // Invariant: after the events up to time t, active is the number of sessions open at t.
        for (int[] e : events) {
            active += e[1];
            best = Math.max(best, active);
        }
        return best;
    }

    // Minutes are small here, so a difference array works too: no sort and no tie rule.
    static int[] openPerMinute(int[][] sessions, int minutes) {
        int[] diff = new int[minutes + 1];
        for (int[] s : sessions) {
            diff[s[0]]++;                              // open from login
            diff[s[1]]--;                              // closed from logout: half-open
        }
        int[] open = new int[minutes];
        int running = 0;
        for (int t = 0; t < minutes; t++) open[t] = running += diff[t];
        return open;
    }

    // The same number from a min-heap of logout minutes, one entry per busy server.
    static int serversByHeap(int[][] sessions) {
        int[][] byLogin = sessions.clone();
        Arrays.sort(byLogin, Comparator.comparingInt(s -> s[0]));
        PriorityQueue<Integer> busyUntil = new PriorityQueue<>();
        for (int[] s : byLogin) {
            if (!busyUntil.isEmpty() && busyUntil.peek() <= s[0]) busyUntil.poll();   // reuse a freed server
            busyUntil.offer(s[1]);
        }
        return busyUntil.size();
    }

    public static void main(String[] args) {
        int[][] sessions = {{0, 5}, {2, 6}, {5, 9}, {6, 8}, {8, 12}, {9, 10}};
        StringBuilder sb = new StringBuilder();
        for (int[] s : sessions) sb.append("[").append(s[0]).append(", ").append(s[1]).append(") ");
        System.out.println("sessions: " + sb.toString().trim());
        System.out.println("peak, -1 before +1 at equal minutes: " + peak(sessions, true, false));
        System.out.println("peak, +1 before -1 at equal minutes: " + peak(sessions, false, false));
        System.out.println("read as closed [login, logout], end event at logout + 1: " + peak(sessions, true, true));
        int[] open = openPerMinute(sessions, 13);
        System.out.println("difference array, open per minute 0..12: " + Arrays.toString(open)
                + ", peak " + Arrays.stream(open).max().getAsInt());
        System.out.println("servers from a min-heap of logout minutes: " + serversByHeap(sessions));
    }
}
