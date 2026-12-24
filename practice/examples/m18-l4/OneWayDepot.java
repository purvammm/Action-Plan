import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

// Lesson 18.4: reverse the question and the edges. Yard tracks are one-way. Which sidings can send a
// rake to the depot (siding 7)? Asking each siding separately repeats the same search; reversing
// every track and searching once from the depot answers for all of them. Searching forwards from the
// depot answers a different question: where the depot can send rakes.
// Run:  java --source 21 OneWayDepot.java
public class OneWayDepot {
    static long work;

    static boolean[] reach(List<List<Integer>> out, int start) {
        boolean[] seen = new boolean[out.size()];
        int[] queue = new int[out.size()];
        int head = 0, tail = 0;
        seen[start] = true;
        queue[tail++] = start;
        while (head < tail) {
            int u = queue[head++];
            work++;
            for (int v : out.get(u)) if (!seen[v]) { seen[v] = true; queue[tail++] = v; }
        }
        return seen;
    }

    static String list(boolean[] mark) {
        List<Integer> out = new ArrayList<>();
        for (int v = 0; v < mark.length; v++) if (mark[v]) out.add(v);
        return out.toString();
    }

    public static void main(String[] args) {
        int n = 8, depot = 7;
        int[][] tracks = {{0, 1}, {1, 7}, {2, 1}, {3, 2}, {4, 3}, {4, 5}, {5, 6}, {6, 5}, {7, 0}};   // u -> v
        List<List<Integer>> out = new ArrayList<>(), back = new ArrayList<>();
        for (int v = 0; v < n; v++) { out.add(new ArrayList<>()); back.add(new ArrayList<>()); }
        for (int[] t : tracks) { out.get(t[0]).add(t[1]); back.get(t[1]).add(t[0]); }

        work = 0;
        boolean[] each = new boolean[n];
        for (int s = 0; s < n; s++) each[s] = reach(out, s)[depot];
        System.out.println("one search per siding:  can reach the depot " + list(each) + ", " + work + " polls");
        work = 0;
        boolean[] reversed = reach(back, depot);
        System.out.println("one reversed search:    can reach the depot " + list(reversed) + ", " + work + " polls");
        System.out.println("forward from the depot: depot can reach     " + list(reach(out, depot)) + " (a different question)");
        System.out.println("same answer: " + Arrays.equals(each, reversed));
    }
}
