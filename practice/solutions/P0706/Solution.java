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
                Trace.row("call", "put(" + key + ", " + value + ")", "returns", "", "bucket", i, "chains, newest first", chains(), "size", size, "buckets", buckets.length); // @trace
                return;
            }
        }
        buckets[i] = new Node(key, value, buckets[i]);   // a new key: prepend it to the chain
        if (++size > buckets.length * 3 / 4) resize();
        Trace.row("call", "put(" + key + ", " + value + ")", "returns", "", "bucket", indexFor(key, buckets.length), "chains, newest first", chains(), "size", size, "buckets", buckets.length); // @trace
    }

    public int get(int key) {
        for (Node n = buckets[indexFor(key, buckets.length)]; n != null; n = n.next) {
            if (n.key == key) Trace.row("call", "get(" + key + ")", "returns", n.value, "bucket", indexFor(key, buckets.length), "chains, newest first", chains(), "size", size, "buckets", buckets.length); // @trace
            if (n.key == key) return n.value;
        }
        Trace.row("call", "get(" + key + ")", "returns", -1, "bucket", indexFor(key, buckets.length), "chains, newest first", chains(), "size", size, "buckets", buckets.length); // @trace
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
                Trace.row("call", "remove(" + key + ")", "returns", "", "bucket", i, "chains, newest first", chains(), "size", size, "buckets", buckets.length); // @trace
                return;
            }
        }
        Trace.row("call", "remove(" + key + ")", "returns", "", "bucket", i, "chains, newest first", chains(), "size", size, "buckets", buckets.length); // @trace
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
                int i = indexFor(n.key, buckets.length);
                n.next = buckets[i];
                buckets[i] = n;
                n = next;
            }
        }
    }
    private String chains() { StringBuilder sb = new StringBuilder(); for (int b = 0; b < buckets.length; b++) { if (buckets[b] == null) continue; if (sb.length() > 0) sb.append("  "); sb.append(b).append(": "); for (Node n = buckets[b]; n != null; n = n.next) { sb.append(n.key).append('=').append(n.value); if (n.next != null) sb.append(" -> "); } } return sb.toString(); } // @trace
}
