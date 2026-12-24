/**
 * A hash map with separate chaining (milestone after M5, lesson 5.2).
 *
 * <p>Build here: {@code ChainedHashMap<K, V>} with {@code get}, {@code put}, {@code remove},
 * {@code containsKey} and {@code size}: an array of buckets, each a chain of entries, that
 * doubles when the size passes capacity times the load factor. Example invariant: every entry
 * is in the bucket that its key's hash selects, and no key appears twice. Decide whether a null
 * key is allowed, and test that choice.
 *
 * <p>Reference for the randomised test: {@code java.util.HashMap}.
 */
package dsajava.hash;
