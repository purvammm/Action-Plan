import java.util.*;

// Lesson 13.3 · Surge rules on one route: rule [from, to, extra] adds extra rupees to every ticket
// sold in [from, to), and when several rules are in force the highest one applies. Print the
// profile as change points [minute, extra]: the skyline problem (LeetCode 218) in another story.
public class FareProfile {
    // rules sorted by from. A max-heap of {extra, to}; ended rules leave the heap only when they
    // reach the top (lazy deletion), because PriorityQueue.remove(Object) would cost O(n) each.
    static List<int[]> profile(int[][] rules, int[] discarded) {
        TreeSet<Integer> edges = new TreeSet<>();          // the profile can only change at an edge
        for (int[] r : rules) { edges.add(r[0]); edges.add(r[1]); }
        PriorityQueue<int[]> inForce = new PriorityQueue<>((p, q) -> Integer.compare(q[0], p[0]));
        List<int[]> points = new ArrayList<>();
        int next = 0, prev = 0;
        // Invariant: after the discard loop at x, every rule with from <= x < to is in the heap,
        // and the top is one of them, so the top's extra is the profile on [x, next edge).
        for (int x : edges) {
            while (next < rules.length && rules[next][0] <= x) {
                inForce.offer(new int[]{rules[next][2], rules[next][1]});
                next++;
            }
            while (!inForce.isEmpty() && inForce.peek()[1] <= x) {   // while, not if: several may have ended
                inForce.poll();
                discarded[0]++;
            }
            int extra = inForce.isEmpty() ? 0 : inForce.peek()[0];
            if (extra != prev) {                                      // a point only where the value changes
                points.add(new int[]{x, extra});
                prev = extra;
            }
        }
        return points;
    }

    // For checking: the highest rule in force at every minute, O(minutes · rules).
    static List<int[]> bruteForce(int[][] rules, int minutes) {
        List<int[]> points = new ArrayList<>();
        int prev = 0;
        for (int t = 0; t <= minutes; t++) {
            int extra = 0;
            for (int[] r : rules) if (r[0] <= t && t < r[1]) extra = Math.max(extra, r[2]);
            if (extra != prev) { points.add(new int[]{t, extra}); prev = extra; }
        }
        return points;
    }

    public static void main(String[] args) {
        int[][] rules = {{1, 5, 30}, {2, 4, 50}, {3, 9, 20}, {6, 8, 40}, {10, 12, 30}, {12, 14, 30}};
        int[] discarded = new int[1];
        List<int[]> points = profile(rules, discarded);
        System.out.println("rules [from, to, extra]: " + Arrays.deepToString(rules));
        System.out.println("profile: " + Arrays.deepToString(points.toArray(new int[0][])));
        System.out.println("brute force agrees: " + Arrays.deepEquals(points.toArray(new int[0][]), bruteForce(rules, 15).toArray(new int[0][])));
        System.out.println("heap entries: " + rules.length + " offered, " + discarded[0] + " discarded at the top");
    }
}
