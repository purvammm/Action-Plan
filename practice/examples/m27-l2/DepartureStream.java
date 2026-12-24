import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.Iterator;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.function.Predicate;

public class DepartureStream {
    record Departure(String train, int minute, boolean cancelled) {}

    // Lazily skips the items that fail the test. Invariant: buffered == true exactly when ahead holds
    // the next item to return; the source has produced the items returned so far, the skipped ones,
    // and ahead if buffered.
    static final class FilterIterator<T> implements Iterator<T> {
        private final Iterator<T> source;
        private final Predicate<T> keep;
        private T ahead;
        private boolean buffered;

        FilterIterator(Iterator<T> source, Predicate<T> keep) {
            this.source = source;
            this.keep = keep;
        }

        @Override
        public boolean hasNext() {                    // does the searching; calling it twice reads nothing new
            while (!buffered && source.hasNext()) {
                T x = source.next();
                if (keep.test(x)) {
                    ahead = x;
                    buffered = true;
                }
            }
            return buffered;
        }

        @Override
        public T next() {
            if (!hasNext()) throw new NoSuchElementException();
            buffered = false;                         // hand the item over and forget it
            return ahead;
        }
    }

    // Counts how many items the wrapped iterator has handed out, to show the laziness.
    static final class Counting<T> implements Iterator<T> {
        private final Iterator<T> it;
        int reads = 0;
        Counting(Iterator<T> it) { this.it = it; }
        public boolean hasNext() { return it.hasNext(); }
        public T next() { reads++; return it.next(); }
    }

    // Flattens nested lists of train numbers lazily. Invariant: the stack holds one iterator per
    // list we are inside, innermost on top; after advance(), next holds the next number or null.
    static final class Flatten implements Iterator<Integer> {
        private final Deque<Iterator<?>> stack = new ArrayDeque<>();
        private Integer next;

        Flatten(List<?> nested) { stack.push(nested.iterator()); }

        private void advance() {
            while (next == null && !stack.isEmpty()) {
                Iterator<?> top = stack.peek();
                if (!top.hasNext()) { stack.pop(); continue; }       // this list is finished
                Object item = top.next();
                if (item instanceof Integer x) next = x;
                else stack.push(((List<?>) item).iterator());        // step into a nested list
            }
        }

        public boolean hasNext() { advance(); return next != null; }

        public Integer next() {
            if (!hasNext()) throw new NoSuchElementException();
            Integer x = next;
            next = null;
            return x;
        }
    }

    public static void main(String[] args) {
        List<Departure> board = List.of(
                new Departure("12951", 960, false), new Departure("12009", 975, true),
                new Departure("22209", 990, false), new Departure("12925", 1005, true),
                new Departure("19019", 1020, false));
        Counting<Departure> source = new Counting<>(board.iterator());
        FilterIterator<Departure> running = new FilterIterator<>(source, d -> !d.cancelled());

        System.out.println("hasNext: " + running.hasNext() + " " + running.hasNext() + ", source reads " + source.reads);
        System.out.println("next: " + running.next().train() + ", source reads " + source.reads);
        System.out.println("next: " + running.next().train() + ", source reads " + source.reads);
        System.out.println("next: " + running.next().train() + ", source reads " + source.reads);
        System.out.println("hasNext: " + running.hasNext() + ", source reads " + source.reads);
        try {
            running.next();
        } catch (NoSuchElementException e) {
            System.out.println("next after the end: NoSuchElementException");
        }

        // Platform groups: trains, some inside sub-groups, some groups empty.
        List<?> groups = List.of(List.of(12951, List.of()), List.of(), 22209, List.of(List.of(19019, 12925)));
        List<Integer> out = new ArrayList<>();
        for (Iterator<Integer> it = new Flatten(groups); it.hasNext(); ) out.add(it.next());
        System.out.println("flattened: " + out);
        System.out.println("only empty lists, hasNext: " + new Flatten(List.of(List.of(), List.of(List.of()))).hasNext());
    }
}
