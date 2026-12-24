/**
 * A binary heap (milestone after M12, lesson 12.1).
 *
 * <p>Build here: {@code BinaryHeap<E>} with a {@code Comparator}, {@code offer}, {@code poll},
 * {@code peek}, {@code size} and a constructor that heapifies a collection in O(n). Example
 * invariant: for every index i > 0, {@code compare(a[(i - 1) / 2], a[i]) <= 0}.
 *
 * <p>Reference for the randomised test: {@code java.util.PriorityQueue}. Compare the values
 * that {@code poll} returns, not the order of the backing arrays, which may differ.
 */
package dsajava.heap;
