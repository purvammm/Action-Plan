// Wrong version w1 of P0332: A greedy walk that cannot back out (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<String> findItinerary(List<List<String>> tickets) {
        Map<String, PriorityQueue<String>> flights = new HashMap<>();
        for (List<String> t : tickets) flights.computeIfAbsent(t.get(0), k -> new PriorityQueue<>()).add(t.get(1));
        List<String> route = new ArrayList<>(List.of("JFK"));
        String at = "JFK";
        while (flights.containsKey(at) && !flights.get(at).isEmpty()) {   // always the smallest ticket
            at = flights.get(at).poll();
            route.add(at);
        }
        return route;
    }
}
