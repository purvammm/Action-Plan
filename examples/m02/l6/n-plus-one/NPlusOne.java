import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/**
 * Counts the backend calls behind one GraphQL query for SangamPlay's match-centre screen
 * (simulated services, no GraphQL library):
 *
 *   match(id: "T20F-2027-MM-BB") {
 *     score { runs wickets overs }
 *     battingTeam { name  players { name runs balls } }     # 11 players
 *     lastBalls(n: 6) { over ball  bowler { name } }         # 6 balls, 2 different bowlers
 *   }
 *
 * Naive resolvers fetch one player per field; batched resolvers (the DataLoader pattern) collect
 * every player id requested at the same depth of the query, drop duplicates and fetch them in one
 * call. Run with: java NPlusOne.java
 */
public class NPlusOne {

    static final Map<String, Integer> calls = new TreeMap<>();   // service -> calls made
    static final List<String> players = new ArrayList<>();
    static final List<String> bowlers = List.of("p_bb_9", "p_bb_10", "p_bb_9", "p_bb_10", "p_bb_9", "p_bb_10");
    static {
        for (int i = 1; i <= 11; i++) players.add("p_mm_" + i);
    }

    static void call(String service) {
        calls.merge(service, 1, Integer::sum);
    }

    public static void main(String[] args) {
        System.out.println("One match-centre query, resolved two ways:");
        naive();
        int naive = report("naive resolvers (one fetch per object)");
        int ids = batched();
        int batched = report("batched resolvers (DataLoader pattern)");
        System.out.printf("    the batch carried %d ids: %d players and %d distinct bowlers%n",
                ids, players.size(), new LinkedHashSet<>(bowlers).size());
        System.out.printf("%nAt 2,000 match-centre queries a second: %,d against %,d backend calls a second.%n",
                naive * 2_000, batched * 2_000);
    }

    /** Each resolver fetches what it needs as soon as it runs. */
    static void naive() {
        calls.clear();
        call("match-service  GetMatch");              // depth 1: match
        call("score-service  GetScore");              // depth 2: score
        call("team-service   GetTeam");               // depth 2: battingTeam
        call("ball-service   LastBalls");             // depth 2: lastBalls
        for (String p : players) call("player-service GetPlayer");   // depth 3: 11 players
        for (String b : bowlers) call("player-service GetPlayer");   // depth 3: 6 bowlers, 4 repeats
    }

    /** Resolvers ask a loader for ids; the loader fetches once per depth, without duplicates. */
    static int batched() {
        calls.clear();
        call("match-service  GetMatch");
        call("score-service  GetScore");
        call("team-service   GetTeam");
        call("ball-service   LastBalls");
        Set<String> wanted = new LinkedHashSet<>(players);   // everything depth 3 asked for
        wanted.addAll(bowlers);
        call("player-service GetPlayers (batch)");
        return wanted.size();
    }

    static int report(String label) {
        int total = calls.values().stream().mapToInt(Integer::intValue).sum();
        System.out.printf("%n  %s: %d backend calls%n", label, total);
        calls.forEach((service, n) -> System.out.printf("    %-36s %2d%n", service, n));
        return total;
    }
}
