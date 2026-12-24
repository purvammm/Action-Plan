import java.util.ArrayList;
import java.util.List;
import java.util.Random;

public class LastKProduct {
    // prefix.get(i): the product of the first i numbers added since the most recent 0, so prefix.get(0) == 1.
    // Every number since that 0 is non-zero, so any product inside the run is a division of two prefixes.
    private final List<Long> prefix = new ArrayList<>(List.of(1L));

    void add(int x) {
        if (x == 0) {                       // a 0 ends the run: every product that reaches back over it is 0
            prefix.clear();
            prefix.add(1L);
        } else {
            prefix.add(prefix.get(prefix.size() - 1) * x);
        }
    }

    long product(int k) {                   // the product of the last k numbers
        int n = prefix.size() - 1;          // numbers since the last 0
        if (k > n) return 0;                // the window reaches the 0
        return prefix.get(n) / prefix.get(n - k);
    }

    public static void main(String[] args) {
        LastKProduct p = new LastKProduct();
        for (int x : new int[]{3, 0, 2, 5, 4}) p.add(x);
        System.out.println("after 3 0 2 5 4: k=2 -> " + p.product(2) + ", k=3 -> " + p.product(3) + ", k=4 -> " + p.product(4));
        p.add(8);
        System.out.println("after 8: k=2 -> " + p.product(2) + ", prefixes " + p.prefix);

        // Check against a brute force on random streams of small numbers (0 to 4).
        Random rnd = new Random(1352);
        int mismatches = 0, queries = 0;
        for (int t = 0; t < 2000; t++) {
            LastKProduct fast = new LastKProduct();
            List<Integer> all = new ArrayList<>();
            for (int step = 0; step < 25; step++) {
                int x = rnd.nextInt(5);
                fast.add(x);
                all.add(x);
                int k = 1 + rnd.nextInt(all.size());
                long slow = 1;
                for (int i = all.size() - k; i < all.size(); i++) slow *= all.get(i);
                queries++;
                if (fast.product(k) != slow) mismatches++;
            }
        }
        System.out.println(queries + " random queries, mismatches: " + mismatches);
    }
}
