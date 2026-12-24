import java.util.*;

public class OfflineDelays {
    static void add(int[] tree, int i) { for (i++; i < tree.length; i += i & -i) tree[i]++; }
    static int prefix(int[] tree, int i) { int s = 0; for (i++; i > 0; i -= i & -i) s += tree[i]; return s; }   // positions 0..i

    record Query(int id, int l, int r, int x) { }               // how many trains in l..r with delay <= x?

    public static void main(String[] args) {
        // Delay in minutes of the trains at positions 0..9 of today's departure list.
        int[] delay = {12, 3, 45, 0, 7, 3, 30, 18, 5, 60};
        Query[] queries = { new Query(0, 0, 9, 10), new Query(1, 2, 6, 7), new Query(2, 4, 8, 30),
                            new Query(3, 0, 4, 0), new Query(4, 1, 9, 59) };
        int n = delay.length;

        // Offline: answer the queries in increasing x, not in the order they were asked.
        Integer[] byDelay = new Integer[n];
        for (int i = 0; i < n; i++) byDelay[i] = i;
        Arrays.sort(byDelay, Comparator.comparingInt(i -> delay[i]));
        Query[] byX = queries.clone();
        Arrays.sort(byX, Comparator.comparingInt(Query::x));

        // Invariant: when query q is answered, the tree marks exactly the positions whose delay <= q.x.
        int[] tree = new int[n + 1];
        int[] answer = new int[queries.length];
        int next = 0;
        StringBuilder order = new StringBuilder();
        for (Query q : byX) {
            while (next < n && delay[byDelay[next]] <= q.x()) add(tree, byDelay[next++]);
            answer[q.id()] = prefix(tree, q.r()) - prefix(tree, q.l() - 1);
            order.append(order.length() > 0 ? ", " : "").append("q").append(q.id()).append(" (x = ").append(q.x()).append(", ").append(next).append(" trains marked)");
        }
        System.out.println("answered in the order " + order);
        for (Query q : queries) {
            int brute = 0;
            for (int i = q.l(); i <= q.r(); i++) if (delay[i] <= q.x()) brute++;
            System.out.println("q" + q.id() + ": positions " + q.l() + ".." + q.r() + ", delay <= " + q.x() + " -> " + answer[q.id()] + " (brute force " + brute + ")");
        }
    }
}
