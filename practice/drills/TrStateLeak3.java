import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class TrStateLeak3 {
    public static void main(String[] args) {
        int n = 3;
        List<List<Integer>> adj = new ArrayList<>(Collections.nCopies(n, new ArrayList<>()));
        adj.get(0).add(1);
        adj.get(1).add(2);
        System.out.println(adj);
        System.out.println(adj.get(2).size());
    }
}
