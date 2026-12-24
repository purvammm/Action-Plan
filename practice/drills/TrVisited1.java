import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;

public class TrVisited1 {
    // Stations 0..3: 0-1, 0-2, 1-3, 2-3 (a diamond).
    static final List<List<Integer>> ADJ = List.of(List.of(1, 2), List.of(0, 3), List.of(0, 3), List.of(1, 2));

    static int pushesMarkingWhenPopped() {
        boolean[] seen = new boolean[4];
        Deque<Integer> q = new ArrayDeque<>();
        q.add(0);
        int pushes = 1;
        while (!q.isEmpty()) {
            int u = q.poll();
            if (seen[u]) continue;
            seen[u] = true;
            for (int v : ADJ.get(u)) if (!seen[v]) { q.add(v); pushes++; }
        }
        return pushes;
    }

    static int pushesMarkingWhenPushed() {
        boolean[] seen = new boolean[4];
        Deque<Integer> q = new ArrayDeque<>();
        q.add(0);
        seen[0] = true;
        int pushes = 1;
        while (!q.isEmpty()) {
            int u = q.poll();
            for (int v : ADJ.get(u)) if (!seen[v]) { seen[v] = true; q.add(v); pushes++; }
        }
        return pushes;
    }

    public static void main(String[] args) {
        System.out.println(pushesMarkingWhenPopped());
        System.out.println(pushesMarkingWhenPushed());
    }
}
