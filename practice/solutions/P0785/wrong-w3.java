// Wrong version w3 of P0785: A DFS that returns the first recursive call's result (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isBipartite(int[][] graph) {
        int[] colour = new int[graph.length];
        for (int start = 0; start < graph.length; start++)
            if (colour[start] == 0 && !paint(graph, start, 1, colour)) return false;
        return true;
    }

    private boolean paint(int[][] graph, int u, int c, int[] colour) {
        colour[u] = c;
        for (int v : graph[u]) {
            if (colour[v] == c) return false;
            if (colour[v] == 0) return paint(graph, v, -c, colour);   // stops after the first branch
        }
        return true;
    }
}
