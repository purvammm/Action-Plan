import java.util.ArrayList;
import java.util.List;
import java.util.Random;

public class SeatSnapshots {
    // A coach's seat statuses, with a snapshot taken as the train leaves each station.
    static final class VersionedSeats {
        // snapId: the id the next snap() returns; every set() so far belongs to version snapId.
        private int snapId = 0;
        // history.get(seat): (version, status) pairs, versions strictly increasing, newest last.
        private final List<List<int[]>> history = new ArrayList<>();

        VersionedSeats(int seats) {
            for (int i = 0; i < seats; i++) history.add(new ArrayList<>());
        }

        void set(int seat, int status) {
            List<int[]> h = history.get(seat);
            if (!h.isEmpty() && h.get(h.size() - 1)[0] == snapId) h.get(h.size() - 1)[1] = status;   // same version: overwrite
            else h.add(new int[]{snapId, status});                                                 // new version: append
        }

        int snap() {
            return snapId++;
        }

        // The status at snapshot s: the last pair with version <= s, or 0 (free) if there is none.
        int get(int seat, int s) {
            List<int[]> h = history.get(seat);
            int lo = 0, hi = h.size();                      // first pair with version > s, in [lo, hi]
            while (lo < hi) {
                int mid = lo + (hi - lo) / 2;
                if (h.get(mid)[0] > s) hi = mid; else lo = mid + 1;
            }
            return lo == 0 ? 0 : h.get(lo - 1)[1];
        }

        // The invariant as code: tests call it after every operation.
        void checkRep() {
            for (List<int[]> h : history)
                for (int i = 0; i < h.size(); i++) {
                    if (h.get(i)[0] > snapId) throw new AssertionError("a version from the future");
                    if (i > 0 && h.get(i - 1)[0] >= h.get(i)[0]) throw new AssertionError("versions not strictly increasing");
                }
        }

        int storedPairs() {
            int total = 0;
            for (List<int[]> h : history) total += h.size();
            return total;
        }
    }

    public static void main(String[] args) {
        VersionedSeats coach = new VersionedSeats(6);       // status: 0 free, 1 booked, 2 blocked
        coach.set(2, 1);
        coach.set(4, 1);
        int pune = coach.snap();                            // leaves Pune
        coach.set(2, 0);                                    // seat 2 cancelled at Lonavala
        coach.set(2, 1);                                    // and rebooked before departure
        coach.set(5, 2);
        int lonavala = coach.snap();
        coach.set(4, 0);
        int karjat = coach.snap();
        System.out.println("snapshots: Pune " + pune + ", Lonavala " + lonavala + ", Karjat " + karjat);
        for (int seat : new int[]{2, 4, 5})
            System.out.println("seat " + seat + ": " + coach.get(seat, pune) + " " + coach.get(seat, lonavala) + " " + coach.get(seat, karjat));
        System.out.println("pairs stored: " + coach.storedPairs());

        // Model-based test: the same random operations on the design and on a slow model that
        // copies the whole coach at every snapshot. checkRep runs after every operation.
        Random rnd = new Random(1146);
        int seats = 50, ops = 20_000, mismatches = 0;
        VersionedSeats fast = new VersionedSeats(seats);
        List<int[]> copies = new ArrayList<>();
        int[] current = new int[seats];
        for (int t = 0; t < ops; t++) {
            int kind = rnd.nextInt(10);
            if (kind < 5) {
                int seat = rnd.nextInt(seats), status = rnd.nextInt(3);
                fast.set(seat, status);
                current[seat] = status;
            } else if (kind < 7) {
                fast.snap();
                copies.add(current.clone());
            } else if (!copies.isEmpty()) {
                int seat = rnd.nextInt(seats), s = rnd.nextInt(copies.size());
                if (fast.get(seat, s) != copies.get(s)[seat]) mismatches++;
            }
            fast.checkRep();
        }
        System.out.println(ops + " random operations, " + copies.size() + " snapshots, mismatches: " + mismatches);
        System.out.println("pairs stored: " + fast.storedPairs() + ", cells in the copies: " + copies.size() * seats);
    }
}
