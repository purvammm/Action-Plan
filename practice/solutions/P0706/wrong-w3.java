// Wrong version w3 of P0706: Rehashing with the old capacity (generated from the reference by tools/run-java.mjs)
class MyHashMap {
    // Invariant: every key in the map is stored in exactly one node, in the chain of bucket
    // indexFor(key, buckets.length); size counts the nodes and stays <= 3/4 of buckets.length.
    private static final class Node {
        final int key;
        int value;
        Node next;
        Node(int key, int value, Node next) { this.key = key; this.value = value; this.next = next; }
    }

    private Node[] buckets = new Node[8];             // a power of two (java.util.HashMap starts at 16)
    private int size;

    public MyHashMap() {
    }

    public void put(int key, int value) {
        int i = indexFor(key, buckets.length);
        for (Node n = buckets[i]; n != null; n = n.next) {
            if (n.key == key) {                       // already present: update in place
                n.value = value;
                return;
            }
        }
        buckets[i] = new Node(key, value, buckets[i]);   // a new key: prepend it to the chain
        if (++size > buckets.length * 3 / 4) resize();
    }

    public int get(int key) {
        for (Node n = buckets[indexFor(key, buckets.length)]; n != null; n = n.next) {
            if (n.key == key) return n.value;
        }
        return -1;
    }

    public void remove(int key) {
        int i = indexFor(key, buckets.length);
        Node prev = null;
        for (Node n = buckets[i]; n != null; prev = n, n = n.next) {
            if (n.key == key) {
                if (prev == null) buckets[i] = n.next;   // the node is the head of its chain
                else prev.next = n.next;
                size--;
                return;
            }
        }
    }

    // Mixes the high bits into the low ones (as java.util.HashMap does), then keeps the low bits:
    // with a power-of-two capacity, h & (capacity - 1) equals h mod capacity.
    private static int indexFor(int key, int capacity) {
        int h = key ^ (key >>> 16);
        return h & (capacity - 1);
    }

    // Doubles the table and moves every node to its bucket for the new capacity.
    private void resize() {
        Node[] old = buckets;
        buckets = new Node[old.length * 2];
        for (Node head : old) {
            Node n = head;
            while (n != null) {
                Node next = n.next;                   // save it before relinking n
                int i = indexFor(n.key, old.length);      // the index for the old capacity
                n.next = buckets[i];
                buckets[i] = n;
                n = next;
            }
        }
    }
}
