// Wrong version w3 of P0133: A shallow copy that points at the original nodes (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public Node cloneGraph(Node node) {
        if (node == null) return null;
        return new Node(node.val, new ArrayList<>(node.neighbors));   // a new list, but of original nodes
    }
}
