// Wrong version w3 of P0332: Recording airports on the way in (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<String> findItinerary(List<List<String>> tickets) {
        Map<String, PriorityQueue<String>> flights = new HashMap<>();
        for (List<String> t : tickets) flights.computeIfAbsent(t.get(0), k -> new PriorityQueue<>()).add(t.get(1));
        List<String> route = new ArrayList<>();
        ArrayDeque<String> stack = new ArrayDeque<>();
        stack.push("JFK");
        route.add("JFK");
        while (!stack.isEmpty()) {
            PriorityQueue<String> next = flights.get(stack.peek());
            if (next != null && !next.isEmpty()) {
                String to = next.poll();
                stack.push(to);
                route.add(to);                       // recorded when we fly there
            } else stack.pop();
        }
        return route;
    }
}
