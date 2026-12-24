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
        Trace.row("call", "addTrain(" + id + ", " + minute + ")", "returns", null, "minuteOf", new TreeMap<>(minuteOf), "byTime (minute:id)", board()); // @trace
    }

    public int delay(int id, int minutes) {
        Integer old = minuteOf.get(id);
        if (old == null) return -1;
        int updated = old + minutes;
        byTime.remove(new Slot(old, id));                       // remove the pair under its old minute first
        byTime.add(new Slot(updated, id));
        minuteOf.put(id, updated);
        Trace.row("call", "delay(" + id + ", " + minutes + ")", "returns", updated, "minuteOf", new TreeMap<>(minuteOf), "byTime (minute:id)", board()); // @trace
        return updated;
    }

    public boolean depart(int id) {
        Integer old = minuteOf.remove(id);
        if (old == null) return false;
        byTime.remove(new Slot(old, id));
        Trace.row("call", "depart(" + id + ")", "returns", true, "minuteOf", new TreeMap<>(minuteOf), "byTime (minute:id)", board()); // @trace
        return true;
    }

    public List<Integer> nextK(int k) {
        List<Integer> ids = new ArrayList<>(k);
        for (Slot s : byTime) {                                 // in order: earliest minute, then smaller id
            if (ids.size() == k) break;
            ids.add(s.id());
        }
        Trace.row("call", "nextK(" + k + ")", "returns", ids, "minuteOf", new TreeMap<>(minuteOf), "byTime (minute:id)", board()); // @trace
        return ids;
    }

    private List<String> board() { List<String> b = new ArrayList<>(); for (Slot s : byTime) b.add(s.minute() + ":" + s.id()); return b; } // @trace
}
