import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

// Lesson 18.1, common mistakes: Collections.nCopies (like Arrays.fill with one object) repeats one
// reference, so every vertex shares a single neighbour list.
public class SharedList {
    public static void main(String[] args) {
        int n = 3;
        int[][] edges = {{0, 1}};
        List<List<Integer>> shared = new ArrayList<>(Collections.nCopies(n, new ArrayList<>()));
        List<List<Integer>> separate = new ArrayList<>();
        for (int v = 0; v < n; v++) separate.add(new ArrayList<>());
        for (int[] e : edges) {
            shared.get(e[0]).add(e[1]);
            shared.get(e[1]).add(e[0]);
            separate.get(e[0]).add(e[1]);
            separate.get(e[1]).add(e[0]);
        }
        System.out.println("nCopies: " + shared + ", same list? " + (shared.get(0) == shared.get(2)));
        System.out.println("loop:    " + separate);
    }
}
