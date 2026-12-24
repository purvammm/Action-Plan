import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Iterator;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Predicate;

// Lesson 27.2 · Iterators and streams. Keep the smallest state that produces the next element on
// demand; do the searching in hasNext(), and buffer what it finds so that hasNext() is idempotent.

// A lazy filter. Invariant: buffered == true exactly when ahead holds the next element to return,
// and the source has produced exactly the elements returned, the ones skipped, and ahead if buffered.
class LookaheadIterator<T> implements Iterator<T> {
    private final Iterator<T> source;
    private final Predicate<T> keep;              // what varies: the test, or no test at all (a peek buffer)
    private T ahead;
    private boolean buffered;                     // a flag, not ahead != null: the source may hold nulls

    LookaheadIterator(Iterator<T> source, Predicate<T> keep) {
        this.source = source;
        this.keep = keep;
    }

    @Override
    public boolean hasNext() {
        while (!buffered && source.hasNext()) {   // read ahead only while nothing is buffered
            T x = source.next();
            if (keep.test(x)) { ahead = x; buffered = true; }
        }
        return buffered;
    }

    @Override
    public T next() {
        if (!hasNext()) throw new NoSuchElementException();   // next() must work without hasNext() first
        buffered = false;
        T x = ahead;
        ahead = null;                             // drop the reference: the caller owns it now
        return x;
    }
}

// Nested lists flattened lazily (the shape of LeetCode 341). Invariant: the stack holds one iterator
// per list we are inside, innermost on top; after advance(), pending is the next integer or null.
// Each list is pushed and popped once: O(1) amortised per element, O(depth) memory.
class FlattenIterator implements Iterator<Integer> {
    private final Deque<Iterator<?>> stack = new ArrayDeque<>();
    private Integer pending;

    FlattenIterator(List<?> nested) { stack.push(nested.iterator()); }

    private void advance() {
        while (pending == null && !stack.isEmpty()) {
            Iterator<?> top = stack.peek();
            if (!top.hasNext()) { stack.pop(); continue; }
            Object item = top.next();
            if (item instanceof Integer x) pending = x;
            else stack.push(((List<?>) item).iterator());   // lists inside lists: one more level
        }
    }

    @Override
    public boolean hasNext() { advance(); return pending != null; }   // true only when a value is ready

    @Override
    public Integer next() {
        if (!hasNext()) throw new NoSuchElementException();
        Integer x = pending;
        pending = null;
        return x;
    }
}

// In-order over a BST with O(h) memory (LeetCode 173). Invariant: the stack holds the left spine of
// the part not yet returned, smallest on top.
class InorderIterator {
    static final class Node { int val; Node left, right; Node(int v) { val = v; } }
    private final Deque<Node> stack = new ArrayDeque<>();

    InorderIterator(Node root) { pushLeft(root); }
    boolean hasNext() { return !stack.isEmpty(); }
    int peek() { return stack.peek().val; }      // a free peek: the top is the next value
    int next() {
        Node n = stack.pop();
        pushLeft(n.right);
        return n.val;
    }
    private void pushLeft(Node n) { for (; n != null; n = n.left) stack.push(n); }
}

// "Make it thread-safe", the short versions.
class ThreadSafeSketches {
    // 1. One lock for every method that touches the shared fields: correct and simple, one at a time.
    static final class SynchronizedCounter {
        private int count;
        synchronized void add() { count++; }
        synchronized int get() { return count; }
    }

    // 2. A concurrent map, and only its atomic compound operations: never get, then put.
    static final ConcurrentHashMap<String, Integer> sold = new ConcurrentHashMap<>();
    static void sell(String station) { sold.merge(station, 1, Integer::sum); }
    static boolean claim(int seat, String who, ConcurrentHashMap<Integer, String> seats) {
        return seats.putIfAbsent(seat, who) == null;    // check and act in one call; no null values allowed
    }
}
