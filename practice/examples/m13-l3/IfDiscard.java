import java.util.*;

// Lesson 13.3 · Try it: the lazy-deletion loop of the fare profile, with while and with if.
public class IfDiscard {
    static List<List<Integer>> profile(int[][] rules, boolean useWhile) {
        TreeSet<Integer> edges = new TreeSet<>();
        for (int[] r : rules) { edges.add(r[0]); edges.add(r[1]); }
        PriorityQueue<int[]> inForce = new PriorityQueue<>((p, q) -> Integer.compare(q[0], p[0]));
        List<List<Integer>> points = new ArrayList<>();
        int next = 0, prev = 0;
        for (int x : edges) {
            while (next < rules.length && rules[next][0] <= x) {
                inForce.offer(new int[]{rules[next][2], rules[next][1]});
                next++;
            }
            if (useWhile) {
                while (!inForce.isEmpty() && inForce.peek()[1] <= x) inForce.poll();
            } else {
                if (!inForce.isEmpty() && inForce.peek()[1] <= x) inForce.poll();
            }
            int extra = inForce.isEmpty() ? 0 : inForce.peek()[0];
            if (extra != prev) {
                points.add(List.of(x, extra));
                prev = extra;
            }
        }
        return points;
    }

    public static void main(String[] args) {
        int[][] rules = {{0, 4, 20}, {1, 3, 60}, {2, 6, 40}};
        System.out.println("while: " + profile(rules, true));
        System.out.println("if:    " + profile(rules, false));
    }
}
