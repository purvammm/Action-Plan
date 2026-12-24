import java.util.*;

class Brute implements Iterator<Integer> {
    // Copies the whole sequence into a list at the start and walks it with an index. It uses
    // O(n) extra memory and needs a finite iterator, but it is obviously right.
    private final List<Integer> items = new ArrayList<>();
    private int pos = 0;

    public Brute(Iterator<Integer> iterator) {
        while (iterator.hasNext()) items.add(iterator.next());
    }

    public Integer peek() {
        return items.get(pos);
    }

    @Override
    public Integer next() {
        return items.get(pos++);
    }

    @Override
    public boolean hasNext() {
        return pos < items.size();
    }
}
