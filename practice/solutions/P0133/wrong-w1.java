// Wrong version w1 of P0133: Copying without remembering what was copied (generated from the reference by tools/run-java.mjs)
class Solution {
    public Node cloneGraph(Node node) {
        if (node == null) return null;
        Node clone = new Node(node.val);
        for (Node next : node.neighbors) clone.neighbors.add(cloneGraph(next));   // copies again and again
        return clone;
    }
}
