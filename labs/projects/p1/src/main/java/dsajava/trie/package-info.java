/**
 * A trie (milestone after M16, lesson 16.1).
 *
 * <p>Build here: {@code Trie} with {@code insert}, {@code contains}, {@code startsWith} and
 * {@code countWithPrefix}. Example invariant: a node is marked as the end of a word exactly when
 * the path from the root spells a word that was inserted.
 *
 * <p>Reference for the randomised test: a {@code java.util.TreeSet<String>}, using
 * {@code ceiling(prefix)} for {@code startsWith} and a scan of the tail set for the count.
 */
package dsajava.trie;
