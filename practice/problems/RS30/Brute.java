import java.util.*;

class Brute {
    // Only a map from id to minute; nextK sorts every train on the board by (minute, id) and takes
    // the first k. O(n log n) per nextK, obviously right.
    private final Map<Integer, Integer> minuteOf = new HashMap<>();

    public Brute() {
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
        List<Integer> ids = new ArrayList<>(minuteOf.keySet());
        ids.sort(Comparator.comparingInt((Integer id) -> minuteOf.get(id)).thenComparingInt(id -> id));
        return new ArrayList<>(ids.subList(0, Math.min(k, ids.size())));
    }
}
