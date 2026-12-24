import java.util.*;

// Lesson 25.3 · Euler paths and circuits with Hierholzer's algorithm.
// Invariant: the stack is a walk from the start along used edges, its top is where the walk is
// now; a vertex is popped onto path only when all its edges are used, so path holds a finished
// tail of the answer, backwards. Reversing path at the end gives the Euler path.
class EulerTemplates {

    // Directed: the start is the vertex with out - in == 1, or any vertex with edges if every
    // vertex is balanced. Returns -1 when the degrees rule out an Euler path.
    static int directedStart(int n, int[][] edges) {
        int[] balance = new int[n];
        for (int[] e : edges) { balance[e[0]]++; balance[e[1]]--; }
        int start = -1, starts = 0, ends = 0;
        for (int u = 0; u < n; u++) {
            if (balance[u] == 1) { starts++; start = u; }
            else if (balance[u] == -1) ends++;
            else if (balance[u] != 0) return -1;
        }
        if (starts > 1 || ends > 1 || starts != ends) return -1;
        if (start == -1) start = edges.length > 0 ? edges[0][0] : 0;   // a circuit: start anywhere
        return start;
    }

    // Directed Hierholzer, iterative. What varies: sort each list (or use a PriorityQueue) when the
    // smallest route in lexical order is required, as in Reconstruct Itinerary.
    static List<Integer> directed(int n, int[][] edges, int start) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) adj.get(e[0]).add(e[1]);
        for (List<Integer> l : adj) Collections.sort(l);
        int[] next = new int[n];                                // u's next unused edge: O(1), no removals
        Deque<Integer> stack = new ArrayDeque<>();
        List<Integer> path = new ArrayList<>();
        stack.push(start);
        while (!stack.isEmpty()) {
            int u = stack.peek();
            if (next[u] < adj.get(u).size()) stack.push(adj.get(u).get(next[u]++));   // go on
            else path.add(stack.pop());                         // stuck: u is the last stop of what remains
        }
        Collections.reverse(path);
        return path.size() == edges.length + 1 ? path : List.of();     // shorter: some edges unreachable
    }

    // Undirected: 0 or 2 vertices of odd degree; start at an odd one if there is one. Each edge is
    // stored at both ends with its index, and one used flag per edge stops it being run twice.
    static List<Integer> undirected(int n, int[][] edges) {
        int[] degree = new int[n];
        List<List<int[]>> g = new ArrayList<>();
        for (int i = 0; i < n; i++) g.add(new ArrayList<>());
        for (int id = 0; id < edges.length; id++) {
            int a = edges[id][0], b = edges[id][1];
            g.get(a).add(new int[]{b, id});
            g.get(b).add(new int[]{a, id});
            degree[a]++;
            degree[b]++;
        }
        int start = edges.length > 0 ? edges[0][0] : 0, odd = 0;
        for (int u = 0; u < n; u++) if (degree[u] % 2 == 1) { odd++; start = u; }
        if (odd != 0 && odd != 2) return List.of();
        boolean[] used = new boolean[edges.length];
        int[] ptr = new int[n];
        Deque<Integer> stack = new ArrayDeque<>();
        List<Integer> path = new ArrayList<>();
        stack.push(start);
        while (!stack.isEmpty()) {
            int u = stack.peek();
            while (ptr[u] < g.get(u).size() && used[g.get(u).get(ptr[u])[1]]) ptr[u]++;   // skip used edges
            if (ptr[u] < g.get(u).size()) {
                int[] e = g.get(u).get(ptr[u]++);
                used[e[1]] = true;                              // used from both ends at once
                stack.push(e[0]);
            } else path.add(stack.pop());
        }
        Collections.reverse(path);
        return path.size() == edges.length + 1 ? path : List.of();
    }
}
