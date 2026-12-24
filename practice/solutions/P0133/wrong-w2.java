// Wrong version w2 of P0133: Registering the copy after its neighbours (generated from the reference by tools/run-java.mjs)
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
        if (done != null) return done;                          // already copied: reuse it
        Node clone = new Node(node.val);
        for (Node next : node.neighbors) clone.neighbors.add(copy(next, copies));
        copies.put(node, clone);                                // registered only after the neighbours
        return clone;
    }
}
