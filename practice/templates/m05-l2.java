import java.util.Map;
import java.util.Objects;

class HashingTemplates {
    // A hash map with separate chaining. Invariant: every key is in exactly one node, in the
    // chain of bucket hash(key) & (table.length - 1); table.length is a power of two; and
    // size <= table.length * 3 / 4 after every put (load factor 0.75).
    static final class ChainedMap<K, V> {
        private static final class Node<K, V> {
            final int hash;
            final K key;
            V value;
            Node<K, V> next;
            Node(int hash, K key, V value, Node<K, V> next) { this.hash = hash; this.key = key; this.value = value; this.next = next; }
        }

        @SuppressWarnings("unchecked")
        private Node<K, V>[] table = (Node<K, V>[]) new Node[16];
        private int size;

        // Spread the high bits into the low ones: the mask below only looks at the low bits.
        private static int hash(Object key) {
            int h = key.hashCode();
            return h ^ (h >>> 16);
        }

        V get(K key) {
            int h = hash(key);
            for (Node<K, V> n = table[h & (table.length - 1)]; n != null; n = n.next) {
                if (n.hash == h && n.key.equals(key)) return n.value;    // hash first (cheap), then equals
            }
            return null;
        }

        void put(K key, V value) {
            int h = hash(key), i = h & (table.length - 1);
            for (Node<K, V> n = table[i]; n != null; n = n.next) {
                if (n.hash == h && n.key.equals(key)) {   // present: update, so the key stays in one node
                    n.value = value;
                    return;
                }
            }
            table[i] = new Node<>(h, key, value, table[i]);
            if (++size > table.length * 3 / 4) resize();   // what varies: the load factor
        }

        @SuppressWarnings("unchecked")
        private void resize() {
            Node<K, V>[] old = table;
            table = (Node<K, V>[]) new Node[old.length * 2];
            for (Node<K, V> head : old) {
                for (Node<K, V> n = head, next; n != null; n = next) {
                    next = n.next;                          // save before relinking
                    int i = n.hash & (table.length - 1);    // the index for the new length
                    n.next = table[i];
                    table[i] = n;
                }
            }
        }
    }

    // A key class: equals and hashCode read the same final fields, so equal keys hash alike and
    // a stored key can never change. A record writes both methods for you:
    // record SeatKey(int coach, int number) {}
    static final class Seat {
        private final int coach, number;
        Seat(int coach, int number) { this.coach = coach; this.number = number; }
        @Override public boolean equals(Object o) {
            return o instanceof Seat s && s.coach == coach && s.number == number;
        }
        @Override public int hashCode() { return 31 * coach + number; }
    }

    // Small, dense keys (here 'a' to 'z'): a counting array instead of a map. No hashing, no
    // boxing, 4 bytes per counter.
    static int[] letterCounts(String s) {
        int[] counts = new int[26];
        for (int i = 0; i < s.length(); i++) counts[s.charAt(i) - 'a']++;
        return counts;
    }

    // Boxed values: compare with equals or unbox first, never with ==.
    static boolean sameCount(Map<String, Integer> counts, String a, String b) {
        return Objects.equals(counts.get(a), counts.get(b));
    }
}
