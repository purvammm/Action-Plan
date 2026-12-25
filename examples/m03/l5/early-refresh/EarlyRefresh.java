import java.util.*;

/**
 * Two simulations in simulated time (seeded, so every run prints the same numbers).
 * 1. One hot key, SangamEats' "top restaurants in Pune" list: what happens at each expiry under five strategies,
 *    including probabilistic early refresh (XFetch: Vattani, Chierichetti and Lowenstein, VLDB 2015).
 * 2. TTL jitter: 100,000 menus cached by one warm-up job, and the busiest second when they expire.
 */
public class EarlyRefresh {
    static final double RATE = 500, TTL = 60, REBUILD = 0.2, DURATION = 630;   // per second, seconds

    enum Strategy { EVERY_MISS, SINGLE_FLIGHT, REFRESH_AHEAD, XFETCH_1, XFETCH_2 }

    public static void main(String[] args) {
        System.out.printf(Locale.ROOT, "One hot key: %.0f requests a second for %.1f minutes, TTL %.0f s, a rebuild takes %.0f ms%n%n",
                RATE, DURATION / 60, TTL, REBUILD * 1000);
        System.out.printf("%-38s %9s %17s %14s%n", "strategy", "rebuilds", "requests waiting", "most at once");
        for (Strategy s : Strategy.values()) simulate(s);
        jitter();
    }

    static void simulate(Strategy strategy) {
        Random rnd = new Random(2027);
        double expiry = TTL, writtenAt = 0;              // the value was cached at t = 0
        List<Double> running = new ArrayList<>();         // completion times of rebuilds in progress
        int rebuilds = 0, waited = 0, mostAtOnce = 0;
        boolean asyncRefresh = false;
        for (double t = 0; t < DURATION; t += -Math.log(1 - rnd.nextDouble()) / RATE) {
            for (Iterator<Double> it = running.iterator(); it.hasNext(); ) {           // finished rebuilds write
                double done = it.next();
                if (done <= t) { it.remove(); writtenAt = done; expiry = done + TTL; asyncRefresh = false; }
            }
            boolean expired = t >= expiry, rebuild = false, waits = false;
            switch (strategy) {
                case EVERY_MISS -> rebuild = waits = expired;                          // each miss rebuilds
                case SINGLE_FLIGHT -> { waits = expired; rebuild = expired && running.isEmpty(); }
                case REFRESH_AHEAD -> {                                                // async refresh after 80% of TTL
                    if (!asyncRefresh && t >= writtenAt + 0.8 * TTL) { rebuild = true; asyncRefresh = true; }
                    waits = expired;
                }
                case XFETCH_1, XFETCH_2 -> {                                           // each request decides alone
                    double beta = strategy == Strategy.XFETCH_1 ? 1 : 2;
                    rebuild = waits = expired || t - REBUILD * beta * Math.log(rnd.nextDouble()) >= expiry;
                }
            }
            if (waits) waited++;
            if (rebuild) {
                running.add(t + REBUILD);
                rebuilds++;
                mostAtOnce = Math.max(mostAtOnce, running.size());        // finished ones were removed above
            }
        }
        String name = switch (strategy) {
            case EVERY_MISS -> "expire; every miss rebuilds";
            case SINGLE_FLIGHT -> "expire; single-flight";
            case REFRESH_AHEAD -> "refresh-ahead at 80% of TTL";
            case XFETCH_1 -> "XFetch, β = 1 (no coordination)";
            case XFETCH_2 -> "XFetch, β = 2";
        };
        System.out.printf(Locale.ROOT, "%-38s %,9d %,17d %,14d%n", name, rebuilds, waited, mostAtOnce);
    }

    /** 100,000 menus cached at 18:00 with TTL 600 s × (1 + jitter × u), u uniform in [0, 1). */
    static void jitter() {
        int menus = 100_000;
        System.out.printf(Locale.ROOT, "%nTTL jitter: %,d menus cached by one warm-up job at 18:00, TTL 600 s%n", menus);
        System.out.println("(every menu is read again within a second of expiring, so each expiry is one database read)");
        System.out.printf("%n%-10s %22s %26s%n", "jitter", "expiries spread over", "busiest second, db reads");
        for (double jitter : new double[] { 0, 0.1, 0.2 }) {
            Random rnd = new Random(18);
            Map<Long, Integer> perSecond = new HashMap<>();
            double first = Double.MAX_VALUE, last = 0;
            for (int i = 0; i < menus; i++) {
                double expiresAt = 600 * (1 + jitter * rnd.nextDouble());
                first = Math.min(first, expiresAt);
                last = Math.max(last, expiresAt);
                perSecond.merge((long) Math.floor(expiresAt), 1, Integer::sum);
            }
            String label = jitter == 0 ? "none" : String.format(Locale.ROOT, "0-%.0f%%", jitter * 100);
            System.out.printf(Locale.ROOT, "%-10s %20.0f s %,26d%n", label, Math.max(1, Math.ceil(last - first)),
                    Collections.max(perSecond.values()));
        }
    }
}
