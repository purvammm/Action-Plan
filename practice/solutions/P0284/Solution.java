import java.util.*;

class PeekingIterator implements Iterator<Integer> {
    // Invariant: if hasPeeked is true, peeked is the next element of the sequence and iter has
    // already moved past it; if hasPeeked is false, the next element (if any) is still in iter.
    private final Iterator<Integer> iter;
    private boolean hasPeeked = false;
    private Integer peeked = null;

    public PeekingIterator(Iterator<Integer> iterator) {
        this.iter = iterator;
    }

    // Returns the next element without moving past it.
    public Integer peek() {
        if (!hasPeeked) {
            peeked = iter.next();              // take the element out once and remember it
            hasPeeked = true;
        }
        Trace.row("call", "peek()", "returns", peeked, "hasPeeked", hasPeeked, "peeked", peeked); // @trace
        return peeked;
    }

    @Override
    public Integer next() {
        Integer value = hasPeeked ? peeked : iter.next();
        hasPeeked = false;                     // the remembered element, if any, is handed over
        peeked = null;
        Trace.row("call", "next()", "returns", value, "hasPeeked", hasPeeked, "peeked", peeked); // @trace
        return value;
    }

    @Override
    public boolean hasNext() {
        Trace.row("call", "hasNext()", "returns", hasPeeked || iter.hasNext(), "hasPeeked", hasPeeked, "peeked", peeked); // @trace
        return hasPeeked || iter.hasNext();
    }
}
