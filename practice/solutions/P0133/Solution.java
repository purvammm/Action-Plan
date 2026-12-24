import java.util.*;

class Solution {
    public Node cloneGraph(Node node) {
        return copy(node, new HashMap<>());
    }

    // Invariant: copies maps every original node whose copy has been created to that copy, so
    // each original is copied exactly once. A copy is registered before its neighbours are
    // copied, so a path that leads back to it (every undirected edge does) finds it and stops.
    private Node copy(Node node, Map<Node, Node> copies) {
        if (node == null) return null;                          // the empty graph
        Node done = copies.get(node);                           // identity: Node keeps Object's equals
        Trace.row("node", node.val, "action", done != null ? "reuse its copy" : "make a copy", "copies before this call", copies.keySet().stream().map(x -> x.val).sorted().toList()); // @trace
        if (done != null) return done;                          // already copied: reuse it
        Node clone = new Node(node.val);
        copies.put(node, clone);                                // register first, then the neighbours
        for (Node next : node.neighbors) clone.neighbors.add(copy(next, copies));
        return clone;
    }
}
