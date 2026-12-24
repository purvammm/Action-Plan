class Solution {
    private int[] parent, size;
    private int groups;

    public int[] groupsAfterClosures(int n, int[][] segments, int[] closures) {
        parent = new int[n];
        size = new int[n];
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
        groups = n;
        boolean[] closes = new boolean[segments.length];
        for (int s : closures) closes[s] = true;
        for (int s = 0; s < segments.length; s++)
            if (!closes[s]) union(segments[s][0], segments[s][1]);    // open for the whole plan
        int q = closures.length;
        int[] answer = new int[q];
        // Invariant: at the top of the loop, the union-find holds exactly the segments still open
        // after closures[0..k], so groups is the answer for step k.
        for (int k = q - 1; k >= 0; k--) {
            answer[k] = groups;
            int[] seg = segments[closures[k]];
            union(seg[0], seg[1]);                                    // going back in time reopens it
            Trace.row("step k", k, "groups after step k", answer[k], "segment reopened", seg.clone(), "groups before step k", groups, "parent", parent.clone()); // @trace
        }
        return answer;
    }

    private int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];                            // path halving
            x = parent[x];
        }
        return x;
    }

    private void union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return;                                         // already joined: no group disappears
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
        groups--;
    }
}
