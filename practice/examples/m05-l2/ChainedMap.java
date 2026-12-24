import java.util.ArrayList;
import java.util.List;

public class ChainedMap {
    // A small hash map with separate chaining, built the way java.util.HashMap starts out:
    // a power-of-two table, a spread hash, a chain of nodes per bucket, and doubling once the
    // table is more than 3/4 full. Invariant: every key is in exactly one node, in the chain of
    // bucket hash(key) & (table.length - 1), and size <= table.length * 3 / 4 after every put.
    static final class SmallMap<K, V> {
        private static final class Node<K, V> {
            final int hash;
            final K key;
            V value;
            Node<K, V> next;

            Node(int hash, K key, V value, Node<K, V> next) {
                this.hash = hash;
                this.key = key;
                this.value = value;
                this.next = next;
            }
        }

        private Node<K, V>[] table;
        private int size;

        @SuppressWarnings("unchecked")
        SmallMap(int capacity) {                         // capacity must be a power of two
            table = (Node<K, V>[]) new Node[capacity];
        }

        // Mix the high 16 bits into the low 16, as java.util.HashMap.hash does.
        static int hash(Object key) {
            int h = key.hashCode();
            return h ^ (h >>> 16);
        }

        V get(K key) {
            int h = hash(key);
            for (Node<K, V> n = table[h & (table.length - 1)]; n != null; n = n.next) {
                if (n.hash == h && n.key.equals(key)) return n.value;
            }
            return null;
        }

        void put(K key, V value) {
            int h = hash(key), i = h & (table.length - 1);
            for (Node<K, V> n = table[i]; n != null; n = n.next) {
                if (n.hash == h && n.key.equals(key)) {   // the key is already here: update it
                    n.value = value;
                    return;
                }
            }
            table[i] = new Node<>(h, key, value, table[i]);   // a new key: put it at the front of the chain
            if (++size > table.length * 3 / 4) resize();
        }

        @SuppressWarnings("unchecked")
        private void resize() {
            Node<K, V>[] old = table;
            table = (Node<K, V>[]) new Node[old.length * 2];
            for (Node<K, V> head : old) {
                Node<K, V> n = head;
                while (n != null) {
                    Node<K, V> next = n.next;             // save it: relinking n overwrites n.next
                    int i = n.hash & (table.length - 1);  // the index for the NEW length
                    n.next = table[i];
                    table[i] = n;
                    n = next;
                }
            }
        }

        String buckets() {
            List<String> out = new ArrayList<>();
            for (int b = 0; b < table.length; b++) {
                if (table[b] == null) continue;
                List<String> chain = new ArrayList<>();
                for (Node<K, V> n = table[b]; n != null; n = n.next) chain.add(n.key + "=" + n.value);
                out.add(b + ": " + String.join(" -> ", chain));
            }
            return "size " + size + ", " + table.length + " buckets | " + String.join(" | ", out);
        }
    }

    public static void main(String[] args) {
        SmallMap<String, String> stations = new SmallMap<>(4);   // threshold 4 * 3 / 4 = 3
        stations.put("PUN", "Pune");
        stations.put("AGR", "Agra");
        stations.put("SUR", "Surat");
        System.out.println(stations.buckets());
        stations.put("AHM", "Ahmedabad");                        // size 4 > 3: the table doubles
        System.out.println(stations.buckets());
        System.out.println("get(AGR) = " + stations.get("AGR") + ", get(DEL) = " + stations.get("DEL"));
        stations.put("SUR", "Surat Junction");                   // an existing key: no new node
        System.out.println(stations.buckets());
    }
}
