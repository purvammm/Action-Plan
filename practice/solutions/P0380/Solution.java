import java.util.*;

class RandomizedSet {
    // Invariant: values holds every element of the set exactly once, in no particular order, and
    // indexOf maps each element to its position in values.
    private final List<Integer> values = new ArrayList<>();
    private final Map<Integer, Integer> indexOf = new HashMap<>();
    private final Random random = new Random();

    public RandomizedSet() {
    }

    public boolean insert(int val) {
        if (indexOf.containsKey(val)) return false;
        indexOf.put(val, values.size());
        values.add(val);                                     // amortised O(1) at the end
        Trace.row("call", "insert(" + val + ")", "returns", true, "values", new ArrayList<>(values), "indexOf", new TreeMap<>(indexOf)); // @trace
        return true;
    }

    public boolean remove(int val) {
        Integer at = indexOf.get(val);
        if (at == null) return false;
        int last = values.get(values.size() - 1);
        values.set(at, last);                                // move the last element into the hole
        indexOf.put(last, at);
        values.remove(values.size() - 1);                    // remove(int index): nothing shifts
        indexOf.remove(val);                                 // after the move, so val == last works too
        Trace.row("call", "remove(" + val + ")", "returns", true, "values", new ArrayList<>(values), "indexOf", new TreeMap<>(indexOf)); // @trace
        return true;
    }

    public int getRandom() {
        return values.get(random.nextInt(values.size()));    // each index equally likely
    }
}
