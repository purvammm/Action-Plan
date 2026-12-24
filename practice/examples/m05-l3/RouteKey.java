import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

public class RouteKey {
    // A route regardless of direction: the smaller station code first.
    record Route(String a, String b) {
        static Route of(String from, String to) {
            return from.compareTo(to) <= 0 ? new Route(from, to) : new Route(to, from);
        }
    }

    public static void main(String[] args) {
        String[][] journeys = {{"A", "BC"}, {"BC", "A"}, {"AB", "C"}, {"SML", "SML"}};

        // 1. The two codes joined as text: A-BC and AB-C collide, A-BC and BC-A do not meet.
        Map<String, List<Integer>> byText = new TreeMap<>();
        for (int i = 0; i < journeys.length; i++) byText.computeIfAbsent(journeys[i][0] + journeys[i][1], k -> new ArrayList<>()).add(i);
        System.out.println("joined text: " + byText);

        // 2. A set of the two codes: right for different stations, but a loop has a repeated element.
        try {
            for (String[] j : journeys) Set.of(j[0], j[1]);
            System.out.println("Set.of: no exception");
        } catch (IllegalArgumentException e) {
            System.out.println("Set.of: " + e.getMessage());
        }

        // 3. A record with the smaller code first: equal exactly for the same route.
        Map<String, List<Integer>> byRoute = new TreeMap<>();
        for (int i = 0; i < journeys.length; i++) byRoute.computeIfAbsent(Route.of(journeys[i][0], journeys[i][1]).toString(), k -> new ArrayList<>()).add(i);
        System.out.println("record: " + byRoute);
    }
}
