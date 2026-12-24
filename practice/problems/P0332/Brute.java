import java.util.*;

class Brute {
    // Backtracking over the tickets in sorted order: the first route that uses every ticket is the
    // smallest one. Exponential in the worst case, but obviously correct for small inputs.
    public List<String> findItinerary(List<List<String>> tickets) {
        List<List<String>> sorted = new ArrayList<>(tickets);
        sorted.sort(Comparator.comparing((List<String> t) -> t.get(0)).thenComparing(t -> t.get(1)));
        boolean[] used = new boolean[sorted.size()];
        List<String> route = new ArrayList<>(List.of("JFK"));
        search(sorted, used, route);
        return route;
    }

    private boolean search(List<List<String>> tickets, boolean[] used, List<String> route) {
        if (route.size() == tickets.size() + 1) return true;
        String at = route.get(route.size() - 1);
        for (int i = 0; i < tickets.size(); i++) {
            if (used[i] || !tickets.get(i).get(0).equals(at)) continue;
            used[i] = true;
            route.add(tickets.get(i).get(1));
            if (search(tickets, used, route)) return true;
            used[i] = false;
            route.remove(route.size() - 1);
        }
        return false;
    }
}
