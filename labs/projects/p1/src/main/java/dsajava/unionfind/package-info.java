/**
 * Union-find (milestone after M19, lesson 19.1).
 *
 * <p>Build here: {@code UnionFind} over the elements 0 to n - 1 with {@code find},
 * {@code union} (returning false when the two were already together), {@code connected},
 * {@code size} of a set and the number of sets, using path compression and union by size.
 * Example invariant: following parent links from any element ends at its set's root, and a
 * root's size is the number of elements in its set.
 *
 * <p>Reference for the randomised test: a plain array of set labels that relabels a whole set on
 * every union, which is slow but obviously right.
 */
package dsajava.unionfind;
