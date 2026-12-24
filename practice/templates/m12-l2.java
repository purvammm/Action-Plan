import java.util.*;

// Lesson 12.2 · PriorityQueue in practice: comparators with full tie rules, and lazy deletion
// in place of the decrease-key operation that PriorityQueue does not have.
class PriorityQueueTemplates {

    // ---------------------------------------------------------------- comparators
    record Job(int priority, long seq, String name) {}   // seq = arrival order, for first-come ties

    // Smaller priority first; equal priorities first-come, first-served. A total order: no ties left.
    static final Comparator<Job> BEST_FIRST =
            Comparator.comparingInt(Job::priority).thenComparingLong(Job::seq);

    // A max-heap of ints. Never (a, b) -> b - a: the subtraction overflows for large values.
    static PriorityQueue<Integer> maxHeap() {
        return new PriorityQueue<>(Comparator.reverseOrder());
    }

    // The elements in priority order without emptying the queue: O(n log n) on a copy.
    static <T> List<T> inPriorityOrder(PriorityQueue<T> pq, Comparator<? super T> order) {
        List<T> copy = new ArrayList<>(pq);              // the internal array order, not sorted
        copy.sort(order);
        return copy;
    }

    // ---------------------------------------------------------------- lazy deletion
    record Entry(int priority, String key) {}

    // A min-heap of keys whose priorities can change or be removed, each in O(log n) amortised.
    static final class LazyMinHeap {
        private final PriorityQueue<Entry> heap = new PriorityQueue<>(
                Comparator.comparingInt(Entry::priority).thenComparing(Entry::key));
        private final Map<String, Integer> live = new HashMap<>();   // key -> its current priority

        // Invariant: every live key has exactly one live entry in the heap, the one whose priority
        // equals live.get(key); every other entry is stale and is skipped when it reaches the top.

        void set(String key, int priority) {             // insert, or change the priority
            heap.offer(new Entry(priority, key));        // never update an entry in place
            live.put(key, priority);
        }

        void remove(String key) {
            live.remove(key);                            // O(1); the entry stays, now stale
        }

        Entry peek() {
            dropStale();
            return heap.peek();                          // null when nothing live is left
        }

        Entry poll() {
            dropStale();
            Entry top = heap.poll();
            if (top != null) live.remove(top.key());
            return top;
        }

        int size() {
            return live.size();                          // live keys, not heap entries
        }

        private void dropStale() {
            while (!heap.isEmpty() && !isLive(heap.peek())) heap.poll();
        }

        private boolean isLive(Entry e) {
            Integer p = live.get(e.key());
            return p != null && p == e.priority();       // unboxes p: never compare two Integers with ==
        }
    }
}
