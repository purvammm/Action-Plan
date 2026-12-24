import java.util.ArrayList;
import java.util.List;

// Lesson 18.1, fix the bug: CSES numbers vertices from 1 to n, the lists from 0 to n - 1.
public class OneBased {
    public static void main(String[] args) {
        int n = 5;
        int[][] input = {{1, 2}, {4, 5}};                    // two edges as the judge writes them
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        try {
            for (int[] e : input) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        } catch (IndexOutOfBoundsException ex) {
            System.out.println("without - 1: " + ex.getMessage());
        }
        for (List<Integer> list : adj) list.clear();
        for (int[] e : input) { adj.get(e[0] - 1).add(e[1] - 1); adj.get(e[1] - 1).add(e[0] - 1); }
        System.out.println("with - 1: " + adj);
    }
}
