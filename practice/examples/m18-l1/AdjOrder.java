import java.util.ArrayList;
import java.util.List;

// Lesson 18.1, try it: the order of each adjacency list is the order in which the edges were added.
public class AdjOrder {
    public static void main(String[] args) {
        int n = 4;
        int[][] edges = {{0, 1}, {1, 2}, {2, 0}, {2, 3}};
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            adj.get(e[1]).add(e[0]);
        }
        System.out.println("adj.get(2) = " + adj.get(2) + ", adj = " + adj);
    }
}
