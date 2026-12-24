import java.util.*;

// Lesson 25.1 · Bridges and articulation points with discovery times and low-links.
// Invariant: when the search finishes u, low[u] is the smallest discovery time reachable from u's
// DFS subtree using tree edges downwards and at most one other edge upwards (the edge u arrived
// by does not count). A tree edge u-v is a bridge iff low[v] > disc[u]; a non-root u is a cut
// vertex iff some child v has low[v] >= disc[u]; a root is one iff it has at least two children.
class LowLinkTemplates {

    static final class LowLink {
        int n, timer;
        int[] disc, low;                      // disc[u] == -1: not discovered yet
        int[][] adj, ids;                     // adj[u][j] is a neighbour, ids[u][j] the edge's index
        boolean[] cut;
        List<Integer> bridges = new ArrayList<>();   // edge indices

        // What varies: 0- or 1-based labels; whether repeated edges exist (then skip by edge id, as
        // here, never by the parent vertex); whether you need bridges, cut vertices, or both.
        LowLink(int n, int[][] edges) {
            this.n = n;
            int[] deg = new int[n];
            for (int[] e : edges) { deg[e[0]]++; deg[e[1]]++; }
            adj = new int[n][];
            ids = new int[n][];
            for (int u = 0; u < n; u++) { adj[u] = new int[deg[u]]; ids[u] = new int[deg[u]]; }
            int[] fill = new int[n];
            for (int i = 0; i < edges.length; i++) {
                int a = edges[i][0], b = edges[i][1];
                adj[a][fill[a]] = b; ids[a][fill[a]++] = i;
                adj[b][fill[b]] = a; ids[b][fill[b]++] = i;
            }
            disc = new int[n];
            low = new int[n];
            Arrays.fill(disc, -1);
            cut = new boolean[n];
        }

        // Recursive version: clearest, but n levels deep on a line of n vertices. Run it on a thread
        // with a large stack (see runWithBigStack) or use the iterative version for n near 10^5.
        void dfs(int u, int parentEdge) {
            disc[u] = low[u] = timer++;
            int children = 0;
            for (int j = 0; j < adj[u].length; j++) {
                int v = adj[u][j], id = ids[u][j];
                if (id == parentEdge) continue;                     // only the edge we arrived by
                if (disc[v] == -1) {
                    children++;
                    dfs(v, id);
                    low[u] = Math.min(low[u], low[v]);              // whatever v's subtree reaches, u's does
                    if (low[v] > disc[u]) bridges.add(id);
                    if (parentEdge != -1 && low[v] >= disc[u]) cut[u] = true;
                } else {
                    low[u] = Math.min(low[u], disc[v]);             // a back edge: disc, not low
                }
            }
            if (parentEdge == -1 && children >= 2) cut[u] = true;
        }

        void runRecursive() {
            for (int s = 0; s < n; s++) if (disc[s] == -1) dfs(s, -1);   // every component
        }

        static void runWithBigStack(Runnable task) throws InterruptedException {
            Thread t = new Thread(null, task, "dfs", 1L << 27);    // 128 MB of stack for deep recursion
            t.start();
            t.join();
        }

        // Iterative version: the same visits with an explicit stack. next[u] is the index of u's next
        // neighbour to try; parentEdge[u] the edge u arrived by. A vertex is finished when it runs out
        // of neighbours, and only then does its low value flow up to its parent.
        void runIterative() {
            int[] next = new int[n], parentEdge = new int[n], parent = new int[n], children = new int[n];
            int[] stack = new int[n];
            for (int s = 0; s < n; s++) {
                if (disc[s] != -1) continue;
                int top = 0;
                stack[top++] = s;
                parent[s] = -1;
                parentEdge[s] = -1;
                disc[s] = low[s] = timer++;
                while (top > 0) {
                    int u = stack[top - 1];
                    if (next[u] < adj[u].length) {
                        int j = next[u]++;
                        int v = adj[u][j], id = ids[u][j];
                        if (id == parentEdge[u]) continue;
                        if (disc[v] == -1) {                        // tree edge: go down
                            parent[v] = u;
                            parentEdge[v] = id;
                            children[u]++;
                            disc[v] = low[v] = timer++;
                            stack[top++] = v;
                        } else low[u] = Math.min(low[u], disc[v]);
                    } else {                                        // u is finished
                        top--;
                        int p = parent[u];
                        if (p != -1) {
                            low[p] = Math.min(low[p], low[u]);
                            if (low[u] > disc[p]) bridges.add(parentEdge[u]);
                            if (parent[p] != -1 && low[u] >= disc[p]) cut[p] = true;
                        } else if (children[u] >= 2) cut[u] = true;
                    }
                }
            }
        }
    }
}
