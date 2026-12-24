import java.util.*;

class Brute {
    // A plain list: contains and remove(Object) scan it, O(n) per call. Obviously correct.
    private final List<Integer> values = new ArrayList<>();
    private final Random random = new Random();

    public Brute() {
    }

    public boolean insert(int val) {
        if (values.contains(val)) return false;
        values.add(val);
        return true;
    }

    public boolean remove(int val) {
        return values.remove(Integer.valueOf(val));          // the Object overload, not the index one
    }

    public int getRandom() {
        return values.get(random.nextInt(values.size()));
    }
}
