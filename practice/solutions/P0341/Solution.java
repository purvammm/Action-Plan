import java.util.*;

public class NestedIterator implements Iterator<Integer> {
    // Invariant: between calls, either pending holds the next integer, or pending is null and the
    // integers still to come are exactly those the iterators on the stack have not yet reached,
    // read from the top of the stack down.
    private final ArrayDeque<Iterator<NestedInteger>> stack = new ArrayDeque<>();
    private Integer pending = null;

    public NestedIterator(List<NestedInteger> nestedList) {
        stack.push(nestedList.iterator());
    }

    @Override
    public Integer next() {
        advance();
        if (pending == null) throw new NoSuchElementException();
        Integer value = pending;
        pending = null;
        Trace.row("call", "next()", "returns", value, "pending", pending, "stack depth", stack.size()); // @trace
        return value;
    }

    @Override
    public boolean hasNext() {
        advance();
        Trace.row("call", "hasNext()", "returns", pending != null, "pending", pending, "stack depth", stack.size()); // @trace
        return pending != null;
    }

    // Moves forward until pending holds the next integer or every list is used up. It does nothing
    // when an integer is already pending, so hasNext() can be called any number of times.
    private void advance() {
        while (pending == null && !stack.isEmpty()) {
            Iterator<NestedInteger> top = stack.peek();
            if (!top.hasNext()) {
                stack.pop();                                  // this list is used up
            } else {
                NestedInteger item = top.next();
                if (item.isInteger()) pending = item.getInteger();
                else stack.push(item.getList().iterator());   // go one level deeper
            }
        }
    }
}
