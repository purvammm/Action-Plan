import java.util.*;

public class InspectionRun {
    static String route(List<Integer> stops, String[] name) {
        StringJoiner j = new StringJoiner(" -> ");
        for (int s : stops) j.add(name[s]);
        return j.toString();
    }

    // Directed Euler path with Hierholzer's algorithm. adj lists are sorted, next[u] is u's next
    // unused edge. Invariant: the stack is a walk from the start along used edges; a station is
    // popped onto path only when all its edges are used, so path read backwards is a finished tail.
    static List<Integer> hierholzer(List<List<Integer>> adj, int start, List<String> moves, String[] name) {
        int[] next = new int[adj.size()];
        Deque<Integer> stack = new ArrayDeque<>();
        List<Integer> path = new ArrayList<>();
        stack.push(start);
        while (!stack.isEmpty()) {
            int u = stack.peek();
            if (next[u] < adj.get(u).size()) {
                int v = adj.get(u).get(next[u]++);
                stack.push(v);
                moves.add("+" + name[v]);
            } else {
                path.add(stack.pop());
                moves.add("-" + name[u]);
            }
        }
        Collections.reverse(path);
        return path;
    }

    public static void main(String[] args) {
        // Part 1: one-way segments; the inspection car must run each exactly once.
        String[] name = {"Ahmedabad", "Mumbai", "Vadodara", "Surat", "Anand"};
        int[][] oneWay = {{0, 1}, {0, 2}, {2, 3}, {3, 0}, {2, 4}, {4, 2}};
        int n = name.length;
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        int[] balance = new int[n];                              // out-degree minus in-degree
        for (int[] e : oneWay) { adj.get(e[0]).add(e[1]); balance[e[0]]++; balance[e[1]]--; }
        for (List<Integer> l : adj) Collections.sort(l);         // smallest next station first
        int start = 0;
        for (int u = 0; u < n; u++) if (balance[u] == 1) start = u;
        System.out.println("out - in per station: " + Arrays.toString(balance) + ", so the run starts at " + name[start]);

        // A greedy walk that never backs out: always take the smallest unused segment.
        int[] used = new int[n];
        int at = start, runs = 0;
        while (used[at] < adj.get(at).size()) { at = adj.get(at).get(used[at]++); runs++; }
        System.out.println("greedy walk: stuck at " + name[at] + " after " + runs + " of " + oneWay.length + " segments");

        List<String> moves = new ArrayList<>();
        List<Integer> path = hierholzer(adj, start, moves, name);
        System.out.println("Hierholzer moves (+ push, - pop): " + String.join(" ", moves));
        System.out.println("inspection run: " + route(path, name) + " (" + (path.size() - 1) + " segments)");

        // Part 2: two-way segments; each must be covered once, in either direction.
        String[] yard = {"Vadodara", "Anand", "Nadiad", "Ahmedabad", "Kalol"};
        int[][] twoWay = {{0, 1}, {1, 2}, {2, 0}, {2, 3}, {3, 4}, {4, 2}};
        int m = yard.length;
        List<List<int[]>> g = new ArrayList<>();                 // {neighbour, segment id}
        int[] degree = new int[m];
        for (int i = 0; i < m; i++) g.add(new ArrayList<>());
        for (int id = 0; id < twoWay.length; id++) {
            int a = twoWay[id][0], b = twoWay[id][1];
            g.get(a).add(new int[]{b, id});
            g.get(b).add(new int[]{a, id});
            degree[a]++;
            degree[b]++;
        }
        int odd = 0;
        for (int d : degree) if (d % 2 == 1) odd++;
        System.out.println("degrees " + Arrays.toString(degree) + ": " + odd + " odd, so a closed run exists");
        for (boolean markUsed : new boolean[]{true, false}) {
            boolean[] taken = new boolean[twoWay.length];
            int[] ptr = new int[m];
            Deque<Integer> stack = new ArrayDeque<>();
            List<Integer> circuit = new ArrayList<>();
            stack.push(0);
            while (!stack.isEmpty()) {
                int u = stack.peek();
                while (ptr[u] < g.get(u).size() && markUsed && taken[g.get(u).get(ptr[u])[1]]) ptr[u]++;   // skip used segments
                if (ptr[u] < g.get(u).size()) {
                    int[] e = g.get(u).get(ptr[u]++);
                    taken[e[1]] = true;                          // used from both ends: one flag per segment
                    stack.push(e[0]);
                } else circuit.add(stack.pop());
            }
            Collections.reverse(circuit);
            System.out.println((markUsed ? "with a used flag per segment: " : "without the used flag:        ") + route(circuit, yard) + " (" + (circuit.size() - 1) + " runs over " + twoWay.length + " segments)");
        }
    }
}
