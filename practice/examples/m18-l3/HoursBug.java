import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

// Lesson 18.3, fix the bug: a notice spreads from station 0 to the neighbouring stations every
// hour. How many hours until every station has it? The buggy loop also counts the last round,
// in which the stations told last have nobody new to tell.
public class HoursBug {
    static int hours(List<List<Integer>> adj, boolean fixed) {
        int n = adj.size();
        boolean[] told = new boolean[n];
        Deque<Integer> queue = new ArrayDeque<>();
        told[0] = true;
        queue.offer(0);
        int hours = 0, reached = 1;
        while (!queue.isEmpty() && (!fixed || reached < n)) {
            for (int k = queue.size(); k > 0; k--) {          // exactly one layer per hour
                int u = queue.poll();
                for (int v : adj.get(u)) if (!told[v]) { told[v] = true; reached++; queue.offer(v); }
            }
            hours++;
        }
        return reached < n ? -1 : hours;
    }

    public static void main(String[] args) {
        List<List<Integer>> path = new ArrayList<>();
        for (int v = 0; v < 4; v++) path.add(new ArrayList<>());
        int[][] lines = {{0, 1}, {1, 2}, {2, 3}};
        for (int[] e : lines) { path.get(e[0]).add(e[1]); path.get(e[1]).add(e[0]); }
        System.out.println("buggy: " + hours(path, false) + " hours, fixed: " + hours(path, true) + " hours");
        List<List<Integer>> alone = new ArrayList<>();
        alone.add(new ArrayList<>());
        System.out.println("one station: buggy " + hours(alone, false) + ", fixed " + hours(alone, true));
    }
}
