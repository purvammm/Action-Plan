import java.util.*;

// Lesson 16.3 · Longest-prefix match: a router forwards a packet by the most specific route whose
// prefix matches the destination address. Routes are stored in a binary trie over the address bits.
// Run: java --source 21 RoutingTable.java
public class RoutingTable {
    static final class Node { final Node[] child = new Node[2]; String route; }

    final Node root = new Node();

    static int parse(String ip) {
        int a = 0;
        for (String part : ip.split("\\.")) a = (a << 8) | Integer.parseInt(part);
        return a;
    }

    void add(String cidr, String name) {                       // for example "10.20.0.0/16"
        String[] p = cidr.split("/");
        int addr = parse(p[0]), len = Integer.parseInt(p[1]);
        Node n = root;
        for (int i = 0; i < len; i++) {
            int bit = (addr >>> (31 - i)) & 1;                 // the highest bit first
            if (n.child[bit] == null) n.child[bit] = new Node();
            n = n.child[bit];
        }
        n.route = name + " (" + cidr + ")";
    }

    // Walk the address bits and remember the last node that carries a route.
    String lookup(String ip) {
        int addr = parse(ip);
        Node n = root;
        String best = root.route;
        int depth = 0;
        while (depth < 32) {
            n = n.child[(addr >>> (31 - depth)) & 1];
            if (n == null) break;                             // no longer prefix is stored
            depth++;
            if (n.route != null) best = n.route;
        }
        return best + ", " + depth + " bits walked";
    }

    public static void main(String[] args) {
        RoutingTable t = new RoutingTable();
        t.add("0.0.0.0/0", "internet");
        t.add("10.0.0.0/8", "rail-net");
        t.add("10.20.0.0/16", "bookings");
        t.add("10.20.30.0/24", "payments");
        t.add("10.20.30.128/25", "upi-gateway");
        for (String ip : new String[]{"10.20.30.200", "10.20.30.40", "10.20.99.1", "10.99.1.1", "8.8.8.8"})
            System.out.println(ip + " -> " + t.lookup(ip));
    }
}
