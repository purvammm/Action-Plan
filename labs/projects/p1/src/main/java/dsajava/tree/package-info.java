/**
 * A binary search tree with AVL balancing (milestone after M15, lessons 15.1 and 15.3).
 *
 * <p>Build here: {@code AvlTreeMap<K, V>} with {@code get}, {@code put}, {@code remove},
 * {@code floorKey}, {@code ceilingKey}, {@code size} and in-order iteration. Example invariant:
 * every key in a node's left subtree is smaller and every key in its right subtree is larger,
 * and the heights of a node's two subtrees differ by at most 1.
 *
 * <p>Reference for the randomised test: {@code java.util.TreeMap}. Also check the height bound
 * after every operation.
 */
package dsajava.tree;
