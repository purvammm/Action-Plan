import java.util.*;

// Lesson 12.4 · A k-way merge: three platforms' sorted departure lists become one board.
public class MergeTimetables {
    record Cursor(int time, int list, int index) {}           // the next unread departure of one list

    public static void main(String[] args) {
        String[] platform = {"PF1", "PF2", "PF3"};
        int[][] departures = {                                // 24-hour times, each list sorted
            {605, 740, 915, 1130},
            {620, 700, 1015},
            {540, 905, 915, 1245, 1400}
        };
        // Earlier time first; on equal times the lower platform number first.
        PriorityQueue<Cursor> heap = new PriorityQueue<>(
                Comparator.comparingInt(Cursor::time).thenComparingInt(Cursor::list));
        for (int p = 0; p < departures.length; p++)
            if (departures[p].length > 0) heap.offer(new Cursor(departures[p][0], p, 0));
        List<String> board = new ArrayList<>();
        int polls = 0, maxSize = heap.size();
        // Invariant: the heap holds the first unread departure of every list that has one left,
        // so its root is the earliest departure not yet on the board.
        while (!heap.isEmpty()) {
            Cursor c = heap.poll();
            polls++;
            board.add(String.format(Locale.ROOT, "%04d %s", c.time(), platform[c.list()]));
            int next = c.index() + 1;
            if (next < departures[c.list()].length) heap.offer(new Cursor(departures[c.list()][next], c.list(), next));
            maxSize = Math.max(maxSize, heap.size());
        }
        System.out.println(String.join(", ", board));
        System.out.println(polls + " polls for 12 departures; the heap never held more than " + maxSize + " cursors (k = 3)");
    }
}
