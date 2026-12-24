import java.util.*;

// Lesson 17.4, common mistakes: a memo written with HashMap.computeIfAbsent whose mapping
// function recurses, and so changes the map while computeIfAbsent is still running.
public class ComputeIfAbsent {
    static final Map<Integer, Long> memo = new HashMap<>();

    static long waysByComputeIfAbsent(int stops) {          // tickets of 1 or 2 stops
        if (stops <= 1) return 1;
        return memo.computeIfAbsent(stops, s -> waysByComputeIfAbsent(s - 1) + waysByComputeIfAbsent(s - 2));
    }

    static long waysByGetThenPut(int stops) {
        if (stops <= 1) return 1;
        Long known = memo.get(stops);
        if (known != null) return known;
        long ways = waysByGetThenPut(stops - 1) + waysByGetThenPut(stops - 2);
        memo.put(stops, ways);                               // store after the recursive calls return
        return ways;
    }

    public static void main(String[] args) {
        try {
            System.out.println("computeIfAbsent: " + waysByComputeIfAbsent(30));
        } catch (RuntimeException e) {
            System.out.println("computeIfAbsent: " + e.getClass().getName());
        }
        memo.clear();
        System.out.println("get, then put:   " + waysByGetThenPut(30));
    }
}
