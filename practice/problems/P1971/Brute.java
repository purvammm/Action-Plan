class Brute {
    // Grow the set of vertices reachable from source by sweeping over every edge until a sweep
    // changes nothing: O(V * E) time, no adjacency lists at all.
    public boolean validPath(int n, int[][] edges, int source, int destination) {
        boolean[] reach = new boolean[n];
        reach[source] = true;
        boolean changed = true;
        while (changed) {
            changed = false;
            for (int[] e : edges) {
                if (reach[e[0]] != reach[e[1]]) {
                    reach[e[0]] = true;
                    reach[e[1]] = true;
                    changed = true;
                }
            }
        }
        return reach[destination];
    }
}
