// Wrong version w1 of P0341: A hasNext that only checks for unfinished lists (generated from the reference by tools/run-java.mjs)
import java.util.*;

public class NestedIterator implements Iterator<Integer> {
    private final ArrayDeque<Iterator<NestedInteger>> stack = new ArrayDeque<>();

    public NestedIterator(List<NestedInteger> nestedList) {
        stack.push(nestedList.iterator());
    }

    @Override
    public Integer next() {
        NestedInteger item = stack.peek().next();
        while (!item.isInteger()) {                         // go down until an integer
            stack.push(item.getList().iterator());
            item = stack.peek().next();                     // fails when that list is empty
        }
        return item.getInteger();
    }

    @Override
    public boolean hasNext() {
        while (!stack.isEmpty() && !stack.peek().hasNext()) stack.pop();
        return !stack.isEmpty();                            // an unfinished list may hold no integers
    }
}
