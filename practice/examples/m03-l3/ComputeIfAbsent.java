// Lesson 3.3 · A memo in a HashMap. computeIfAbsent looks like the perfect memo call, but here the
// mapping function recurses and inserts other keys into the same map while the outer call is still
// running, and HashMap detects the change and throws. Look up first, compute, then put.
// Run: java --source 21 ComputeIfAbsent.java
import java.util.ConcurrentModificationException;
import java.util.HashMap;
import java.util.Map;

public class ComputeIfAbsent {
    static Map<Integer, Long> memo = new HashMap<>();

    // ways to cover n stops with tickets for 1 or 2 stops
    static long waysComputeIfAbsent(int n) {
        if (n <= 1) return 1;
        return memo.computeIfAbsent(n, k -> waysComputeIfAbsent(k - 1) + waysComputeIfAbsent(k - 2));
    }

    static long ways(int n) {
        if (n <= 1) return 1;
        Long known = memo.get(n);
        if (known != null) return known;
        long w = ways(n - 1) + ways(n - 2);
        memo.put(n, w);
        return w;
    }

    public static void main(String[] args) {
        try {
            System.out.println("computeIfAbsent: " + waysComputeIfAbsent(30));
        } catch (ConcurrentModificationException e) {
            System.out.println("computeIfAbsent: ConcurrentModificationException");
        }
        memo.clear();
        System.out.println("get, then put:   " + ways(30) + " (" + memo.size() + " entries in the memo)");
    }
}
