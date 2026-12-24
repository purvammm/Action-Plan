// Wrong version w2 of P0284: A hasNext that ignores the kept element (generated from the reference by tools/run-java.mjs)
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
        return peeked;
    }

    @Override
    public Integer next() {
        Integer value = hasPeeked ? peeked : iter.next();
        hasPeeked = false;                     // the remembered element, if any, is handed over
        peeked = null;
        return value;
    }

    @Override
    public boolean hasNext() {
        return iter.hasNext();
    }
}
