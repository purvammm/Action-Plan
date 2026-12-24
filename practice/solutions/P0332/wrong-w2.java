// Wrong version w2 of P0332: A TreeSet of destinations (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<String> findItinerary(List<List<String>> tickets) {
        Map<String, TreeSet<String>> flights = new HashMap<>();          // a set keeps each destination once
        for (List<String> t : tickets) flights.computeIfAbsent(t.get(0), k -> new TreeSet<>()).add(t.get(1));
        List<String> route = new ArrayList<>();
        ArrayDeque<String> stack = new ArrayDeque<>();
        stack.push("JFK");
        while (!stack.isEmpty()) {
            TreeSet<String> next = flights.get(stack.peek());
            if (next != null && !next.isEmpty()) stack.push(next.pollFirst());
            else route.add(stack.pop());
        }
        Collections.reverse(route);
        return route;
    }
}
