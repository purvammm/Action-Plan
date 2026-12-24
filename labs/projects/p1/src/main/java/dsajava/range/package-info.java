/**
 * Range-query trees (milestone after M24, lessons 24.2, 24.3 and 24.4).
 *
 * <p>Build here: {@code FenwickTree} (point update and prefix sum in O(log n)) and
 * {@code LazySegmentTree} (add a value to a range and query the sum of a range, both in
 * O(log n), with lazy propagation). Use {@code long} sums. Example invariant for the Fenwick
 * tree: {@code tree[i]} holds the sum of the {@code i & -i} elements that end at position i
 * (1-based).
 *
 * <p>Reference for the randomised test: a plain {@code long[]} updated and summed with loops.
 */
package dsajava.range;
