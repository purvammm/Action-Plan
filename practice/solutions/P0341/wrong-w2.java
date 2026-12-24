// Wrong version w2 of P0341: A hasNext that reads further every time it is called (generated from the reference by tools/run-java.mjs)
import java.util.*;

public class NestedIterator implements Iterator<Integer> {
    private final ArrayDeque<Iterator<NestedInteger>> stack = new ArrayDeque<>();
    private Integer pending;

    public NestedIterator(List<NestedInteger> nestedList) {
        stack.push(nestedList.iterator());
    }

    @Override
    public Integer next() {
        return pending;                                     // trusts that hasNext() was just called once
    }

    @Override
    public boolean hasNext() {
        while (!stack.isEmpty()) {                          // searches even if an integer is already pending
            if (!stack.peek().hasNext()) { stack.pop(); continue; }
            NestedInteger item = stack.peek().next();
            if (item.isInteger()) { pending = item.getInteger(); return true; }
            stack.push(item.getList().iterator());
        }
        return false;
    }
}
