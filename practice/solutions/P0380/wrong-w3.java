// Wrong version w3 of P0380: A HashSet and an iterator walk (generated from the reference by tools/run-java.mjs)
import java.util.*;

class RandomizedSet {
    private final Set<Integer> set = new HashSet<>();
    private final Random random = new Random();

    public RandomizedSet() {
    }

    public boolean insert(int val) { return set.add(val); }

    public boolean remove(int val) { return set.remove(val); }

    public int getRandom() {                          // walk the iterator to a random position: O(n)
        int skip = random.nextInt(set.size());
        Iterator<Integer> it = set.iterator();
        while (skip-- > 0) it.next();
        return it.next();
    }
}
