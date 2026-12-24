// Wrong version w3 of P0341: A stack of elements pushed in list order (generated from the reference by tools/run-java.mjs)
import java.util.*;

public class NestedIterator implements Iterator<Integer> {
    private final ArrayDeque<NestedInteger> stack = new ArrayDeque<>();

    public NestedIterator(List<NestedInteger> nestedList) {
        for (NestedInteger item : nestedList) stack.push(item);   // the last item ends up on top
    }

    @Override
    public Integer next() {
        hasNext();
        return stack.pop().getInteger();
    }

    @Override
    public boolean hasNext() {
        while (!stack.isEmpty() && !stack.peek().isInteger()) {
            List<NestedInteger> inner = stack.pop().getList();
            for (NestedInteger item : inner) stack.push(item);
        }
        return !stack.isEmpty();
    }
}
