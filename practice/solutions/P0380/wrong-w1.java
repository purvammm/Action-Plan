// Wrong version w1 of P0380: Deleting val from the map before re-pointing the last element (generated from the reference by tools/run-java.mjs)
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
        return true;
    }

    public boolean remove(int val) {
        Integer at = indexOf.get(val);
        if (at == null) return false;
        int last = values.get(values.size() - 1);
        values.set(at, last);                                // move the last element into the hole
        indexOf.remove(val);                                 // removed first...
        indexOf.put(last, at);                               // ...and put back when val is the last element
        values.remove(values.size() - 1);
        return true;
    }

    public int getRandom() {
        return values.get(random.nextInt(values.size()));    // each index equally likely
    }
}
