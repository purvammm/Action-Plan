class Hooks {
    // Test input: [adjList]. adjList[i] lists the values of the neighbours of the node with value
    // i + 1, as on LeetCode. The driver builds that graph, calls cloneGraph on the node with value 1
    // (null for an empty graph) and then checks the copy by object identity: no copied node and no
    // neighbour list may belong to the original, every node must be copied exactly once, and the
    // original must be unchanged. If all of that holds, it returns the copy as an adjacency list,
    // which must equal the input; otherwise it returns a sentence that names the defect.
    static Object drive(Object[] a) throws Exception {
        int[][] adj = ints2(a[0]);
        int n = adj.length;
        Node[] original = new Node[n];
        for (int i = 0; i < n; i++) original[i] = new Node(i + 1);
        for (int i = 0; i < n; i++) for (int v : adj[i]) original[i].neighbors.add(original[v - 1]);
        IdentityHashMap<Object, Boolean> originalParts = new IdentityHashMap<>();
        for (Node x : original) { originalParts.put(x, true); originalParts.put(x.neighbors, true); }

        Node copy = new Solution().cloneGraph(n == 0 ? null : original[0]);

        for (int i = 0; i < n; i++) {                           // the original must be unchanged
            List<Node> nb = original[i].neighbors;
            boolean same = nb.size() == adj[i].length;
            for (int k = 0; same && k < nb.size(); k++) same = nb.get(k) == original[adj[i][k] - 1];
            if (!same) return "the original graph was changed at node " + (i + 1);
        }
        if (n == 0) return copy == null ? new ArrayList<>() : "returned a node for an empty graph";
        if (copy == null) return "returned null for a graph with " + n + " nodes";

        Node[] byValue = new Node[n + 1];                       // walk the copy by identity
        IdentityHashMap<Node, Boolean> seen = new IdentityHashMap<>();
        ArrayDeque<Node> queue = new ArrayDeque<>();
        seen.put(copy, true);
        queue.add(copy);
        while (!queue.isEmpty()) {
            Node x = queue.poll();
            if (originalParts.containsKey(x)) return "the copy shares node " + x.val + " with the original";
            if (originalParts.containsKey(x.neighbors)) return "the copy of node " + x.val + " shares its neighbour list with the original";
            if (x.val < 1 || x.val > n) return "the copy contains a node with value " + x.val;
            if (byValue[x.val] != null) return "node " + x.val + " was copied more than once";
            byValue[x.val] = x;
            for (Node y : x.neighbors) if (y != null && seen.put(y, true) == null) queue.add(y);
        }
        List<List<Integer>> out = new ArrayList<>();
        for (int v = 1; v <= n; v++) {
            if (byValue[v] == null) return "node " + v + " is missing from the copy";
            List<Integer> row = new ArrayList<>();
            for (Node y : byValue[v].neighbors) row.add(y == null ? 0 : y.val);
            out.add(row);
        }
        return out;
    }
}
