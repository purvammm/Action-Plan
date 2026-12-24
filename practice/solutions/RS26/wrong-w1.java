// Wrong version w1 of RS26: Cover the line with the fewest stops, then add the busiest (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int maxDemand(int[] demand, int m, int d) {
        int n = demand.length;
        if (n == 1) return demand[0];
        TreeSet<Integer> stops = new TreeSet<>(List.of(0, n - 1));
        for (int at = 0; at + d < n - 1; ) {                  // jump as far as allowed each time
            at += d;
            stops.add(at);
        }
        if (stops.size() > m) return -1;
        Integer[] order = new Integer[n];
        for (int i = 0; i < n; i++) order[i] = i;
        Arrays.sort(order, (a, b) -> Integer.compare(demand[b], demand[a]));   // the busiest stations first
        for (int s : order) if (stops.size() < m) stops.add(s);               // spend the spare stops on them
        int total = 0;
        for (int s : stops) total += demand[s];
        return total;
    }
}
