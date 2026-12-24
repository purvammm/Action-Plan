// Compiles with an unchecked note, and works: the usual way to get an array of lists. (java-generic-arrays)
import java.util.*;

public class RawArrayOfLists {
    public static void main(String[] args) {
        List<Integer>[] adj = new ArrayList[3];
        for (int i = 0; i < adj.length; i++) adj[i] = new ArrayList<>();
        adj[0].add(2);
        adj[2].add(0);
        List<List<Integer>> nested = new ArrayList<>();
        for (int i = 0; i < 3; i++) nested.add(new ArrayList<>());
        nested.get(0).add(2);
        System.out.println(Arrays.toString(adj) + " " + nested);
    }
}
