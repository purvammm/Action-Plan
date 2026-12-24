import java.util.*;

// A line of 100 000 stations: a recursive depth-first search goes 100 000 calls deep, while an
// explicit stack keeps the depth on the heap. Both compute the size of station 0's subtree.
public class DeepLine {
    static List<List<Integer>> adj = new ArrayList<>();

    static int sizeRecursive(int v, int parent) {
        int size = 1;
        for (int u : adj.get(v)) if (u != parent) size += sizeRecursive(u, v);
        return size;
    }

    public static void main(String[] args) {
        int n = 100_000;
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int v = 1; v < n; v++) { adj.get(v - 1).add(v); adj.get(v).add(v - 1); }
        try {
            System.out.println("recursion: " + sizeRecursive(0, -1));
        } catch (StackOverflowError e) {
            System.out.println("recursion: StackOverflowError");
        }
        int[] parent = new int[n], order = new int[n], size = new int[n];
        Arrays.fill(parent, -1);
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        stack.push(0);
        int k = 0;
        boolean[] seen = new boolean[n];
        seen[0] = true;
        while (!stack.isEmpty()) {
            int v = stack.pop();
            order[k++] = v;
            for (int u : adj.get(v)) if (!seen[u]) { seen[u] = true; parent[u] = v; stack.push(u); }
        }
        for (int i = n - 1; i >= 0; i--) {                       // children before parents
            int v = order[i];
            size[v] += 1;
            if (parent[v] >= 0) size[parent[v]] += size[v];
        }
        System.out.println("explicit stack: " + size[0]);
    }
}
