// Wrong version w4 of RS30: Sorting the whole board on every nextK (generated from the reference by tools/run-java.mjs)
import java.util.*;

class DepartureBoard {
    private final Map<Integer, Integer> minuteOf = new HashMap<>();

    public DepartureBoard() {
    }

    public void addTrain(int id, int minute) {
        minuteOf.put(id, minute);
    }

    public int delay(int id, int minutes) {
        Integer old = minuteOf.get(id);
        if (old == null) return -1;
        minuteOf.put(id, old + minutes);
        return old + minutes;
    }

    public boolean depart(int id) {
        return minuteOf.remove(id) != null;
    }

    public List<Integer> nextK(int k) {
        List<Integer> ids = new ArrayList<>(minuteOf.keySet());       // O(n log n) on every call
        ids.sort(Comparator.comparingInt((Integer id) -> minuteOf.get(id)).thenComparingInt(id -> id));
        return new ArrayList<>(ids.subList(0, Math.min(k, ids.size())));
    }
}
