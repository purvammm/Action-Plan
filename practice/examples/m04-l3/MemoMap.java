import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class MemoMap {
    static Map<Integer, Long> memo = new HashMap<>();

    // A tempting one-liner: the mapping function calls f, which adds entries to the same map.
    static long f(int n) {
        if (n <= 1) return n + 1;
        return memo.computeIfAbsent(n, k -> f(k - 1) + f(k - 2));
    }

    static Map<Integer, Long> shared = new ConcurrentHashMap<>();

    static long g(int n) {
        if (n <= 1) return n + 1;
        return shared.computeIfAbsent(n, k -> g(k - 1) + g(k - 2));
    }

    // The safe version: look up, compute, then put.
    static Map<Integer, Long> safe = new HashMap<>();

    static long h(int n) {
        if (n <= 1) return n + 1;
        Long known = safe.get(n);
        if (known != null) return known;
        long result = h(n - 1) + h(n - 2);
        safe.put(n, result);
        return result;
    }

    public static void main(String[] args) {
        try {
            System.out.println("HashMap.computeIfAbsent: " + f(30));
        } catch (RuntimeException e) {
            System.out.println("HashMap.computeIfAbsent: " + e.getClass().getSimpleName());
        }
        try {
            System.out.println("ConcurrentHashMap.computeIfAbsent: " + g(30));
        } catch (RuntimeException e) {
            System.out.println("ConcurrentHashMap.computeIfAbsent: " + e.getClass().getSimpleName() + " (" + e.getMessage() + ")");
        }
        System.out.println("get, compute, put: " + h(30));
    }
}
