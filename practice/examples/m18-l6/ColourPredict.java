import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;

// Lesson 18.6, try it: BFS two-colouring from vertex 0, neighbours in list order.
public class ColourPredict {
    static String colour(int n, int[][] edges) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        int[] colour = new int[n];
        Arrays.fill(colour, -1);
        Deque<Integer> queue = new ArrayDeque<>();
        boolean ok = true;
        for (int s = 0; s < n && ok; s++) {
            if (colour[s] != -1) continue;
            colour[s] = 0;
            queue.offer(s);
            while (!queue.isEmpty() && ok) {
                int u = queue.poll();
                for (int v : adj.get(u)) {
                    if (colour[v] == -1) { colour[v] = 1 - colour[u]; queue.offer(v); }
                    else if (colour[v] == colour[u]) { ok = false; break; }
                }
            }
        }
        return "colour " + Arrays.toString(colour) + ", bipartite " + ok;
    }

    public static void main(String[] args) {
        System.out.println(colour(5, new int[][]{{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}}));
        System.out.println("with 1-2 added: " + colour(5, new int[][]{{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}, {1, 2}}));
    }
}
