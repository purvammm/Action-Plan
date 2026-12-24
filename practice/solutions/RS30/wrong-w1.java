// Wrong version w1 of RS30: Writing the new minute before removing the old pair (generated from the reference by tools/run-java.mjs)
import java.util.*;

class DepartureBoard {
    // Invariant: minuteOf and byTime describe the same trains: minuteOf maps id to m exactly when
    // the pair (m, id) is in byTime. byTime is ordered by minute, then by id.
    private record Slot(int minute, int id) {}

    private final Map<Integer, Integer> minuteOf = new HashMap<>();
    private final TreeSet<Slot> byTime = new TreeSet<>(Comparator.comparingInt(Slot::minute).thenComparingInt(Slot::id));

    public DepartureBoard() {
    }

    public void addTrain(int id, int minute) {
        Integer old = minuteOf.put(id, minute);
        if (old != null) byTime.remove(new Slot(old, id));      // replace the old entry, never keep two
        byTime.add(new Slot(minute, id));
    }

    public int delay(int id, int minutes) {
        Integer old = minuteOf.get(id);
        if (old == null) return -1;
        int updated = old + minutes;
        minuteOf.put(id, updated);
        byTime.remove(new Slot(minuteOf.get(id), id));         // reads the minute it has just changed
        byTime.add(new Slot(updated, id));
        return updated;
    }

    public boolean depart(int id) {
        Integer old = minuteOf.remove(id);
        if (old == null) return false;
        byTime.remove(new Slot(old, id));
        return true;
    }

    public List<Integer> nextK(int k) {
        List<Integer> ids = new ArrayList<>(k);
        for (Slot s : byTime) {                                 // in order: earliest minute, then smaller id
            if (ids.size() == k) break;
            ids.add(s.id());
        }
        return ids;
    }

}
