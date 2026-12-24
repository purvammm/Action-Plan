import java.util.*;

public class Brute implements Iterator<Integer> {
    // Flattens everything into a list in the constructor with a recursive walk, then reads the
    // list with an index: O(n) extra memory, but obviously right.
    private final List<Integer> flat = new ArrayList<>();
    private int pos = 0;

    public Brute(List<NestedInteger> nestedList) {
        collect(nestedList);
    }

    private void collect(List<NestedInteger> list) {
        for (NestedInteger item : list) {
            if (item.isInteger()) flat.add(item.getInteger());
            else collect(item.getList());
        }
    }

    @Override
    public Integer next() {
        return flat.get(pos++);
    }

    @Override
    public boolean hasNext() {
        return pos < flat.size();
    }
}
