import java.util.*;

class Solution {
    public List<String> findItinerary(List<List<String>> tickets) {
        Map<String, PriorityQueue<String>> flights = new HashMap<>();   // unused tickets, smallest first
        for (List<String> t : tickets) flights.computeIfAbsent(t.get(0), k -> new PriorityQueue<>()).add(t.get(1));
        List<String> route = new ArrayList<>();
        ArrayDeque<String> stack = new ArrayDeque<>();
        stack.push("JFK");
        // Invariant: the stack is a walk from JFK along used tickets, and an airport moves to route
        // only when it has no unused ticket left, so route read backwards is a finished tail of the
        // itinerary.
        while (!stack.isEmpty()) {
            PriorityQueue<String> next = flights.get(stack.peek());
            if (next != null && !next.isEmpty()) {
                stack.push(next.poll());                 // fly on with the smallest unused ticket
                Trace.row("move", "fly to " + stack.peek(), "walk from JFK", new ArrayList<>(stack).reversed(), "finished, last first", new ArrayList<>(route)); // @trace
            } else {
                route.add(stack.pop());                  // stuck here: this airport comes last
                Trace.row("move", "stuck at " + route.get(route.size() - 1), "walk from JFK", new ArrayList<>(stack).reversed(), "finished, last first", new ArrayList<>(route)); // @trace
            }
        }
        Collections.reverse(route);
        return route;
    }
}
