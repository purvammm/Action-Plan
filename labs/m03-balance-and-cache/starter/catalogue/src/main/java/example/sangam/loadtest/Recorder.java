package example.sangam.loadtest;

import example.sangam.catalogue.Json;
import example.sangam.catalogue.PostgresMenus;
import example.sangam.loadtest.ResultsTable.Row;

import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * The lab's load generator and results recorder: {@code java -jar catalogue.jar record <what> [options]}.
 *
 * <pre>
 * lb        round robin (be_rr) and least connections (be_catalogue) with app3 in slow mode, cache bypassed
 * kill      least connections while app2 is killed 5 s into a 20 s run; HAProxy's stats show when it goes DOWN
 * cache     the same reads without the cache (?cache=off), then with it, after a warm-up of every menu
 * stampede  a price change for menu:42, then 1,000 simultaneous reads: to app1 alone, then through HAProxy
 * all       lb, cache, stampede, then kill (last, because it leaves app2 down)
 * </pre>
 * Results go to results/results.csv and results/results.md under the current folder (--out changes it).
 */
public final class Recorder {
    static final String USAGE = """
            usage: java -jar catalogue.jar record lb|kill|cache|stampede|all ... [options]
              --lb URL          HAProxy's frontend (env LB_URL, default http://127.0.0.1:8080)
              --stats URL       HAProxy's stats as CSV (env STATS_URL, default http://127.0.0.1:8404/stats;csv)
              --apps LIST       the instances, name=URL,... (env APP_URLS,
                                default app1=http://127.0.0.1:8091,app2=http://127.0.0.1:8092,app3=http://127.0.0.1:8093)
              --out DIR         where results.csv and results.md go (default results)
              --rate N          requests a second in the steady scenarios (default 200)
              --seconds N       length of each measured period (default 10; the kill run is twice as long)
              --slow-ms N       how much slower app3 is in the lb scenarios (default 500)""";
    static final int STAMPEDE = 1_000;
    static final int HOT_MENU = 42;

    record Options(List<String> scenarios, String lb, String stats, Map<String, String> apps, Path out, double rate,
                   int seconds, long slowMs) {
    }

    private final Options o;
    private final Http http;

    private Recorder(Options o, Http http) {
        this.o = o;
        this.http = http;
    }

    public static int run(String[] args) throws Exception {
        Locale.setDefault(Locale.ROOT);
        Options o;
        try {
            o = parse(args, System.getenv());
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
            System.out.println(USAGE);
            return 2;
        }
        try (Http http = new Http(Duration.ofSeconds(10))) {
            return new Recorder(o, http).runAll();
        }
    }

    static Options parse(String[] args, Map<String, String> env) {
        List<String> scenarios = new ArrayList<>();
        String lb = env.getOrDefault("LB_URL", "http://127.0.0.1:8080");
        String stats = env.getOrDefault("STATS_URL", "http://127.0.0.1:8404/stats;csv");
        String apps = env.getOrDefault("APP_URLS", "app1=http://127.0.0.1:8091,app2=http://127.0.0.1:8092,app3=http://127.0.0.1:8093");
        Path out = Path.of("results");
        double rate = 200;
        int seconds = 10;
        long slowMs = 500;
        for (int i = 0; i < args.length; i++) {
            String a = args[i];
            if (a.equals("-h") || a.equals("--help")) throw new IllegalArgumentException("record: what to measure, and where");
            if (a.startsWith("--")) {
                if (i + 1 >= args.length) throw new IllegalArgumentException(a + " needs a value");
                String v = args[++i];
                try {
                    switch (a) {
                        case "--lb" -> lb = v;
                        case "--stats" -> stats = v;
                        case "--apps" -> apps = v;
                        case "--out" -> out = Path.of(v);
                        case "--rate" -> rate = Double.parseDouble(v);
                        case "--seconds" -> seconds = Integer.parseInt(v);
                        case "--slow-ms" -> slowMs = Long.parseLong(v);
                        default -> throw new IllegalArgumentException("unknown option " + a);
                    }
                } catch (NumberFormatException e) {
                    throw new IllegalArgumentException(a + " needs a number, not " + v);
                }
            } else {
                switch (a) {
                    case "lb", "kill", "cache", "stampede" -> scenarios.add(a);
                    case "all" -> scenarios.addAll(List.of("lb", "cache", "stampede", "kill"));
                    default -> throw new IllegalArgumentException("unknown scenario " + a + " (use lb, kill, cache, stampede or all)");
                }
            }
        }
        if (scenarios.isEmpty()) throw new IllegalArgumentException("say what to record");
        if (rate <= 0 || rate > 2_000 || seconds < 2 || seconds > 120) throw new IllegalArgumentException("--rate must be 1-2000 and --seconds 2-120");
        Map<String, String> appUrls = new LinkedHashMap<>();
        for (String pair : apps.split(",")) {
            String[] kv = pair.split("=", 2);
            if (kv.length != 2) throw new IllegalArgumentException("--apps needs name=URL pairs, not " + pair);
            appUrls.put(kv[0].trim(), strip(kv[1].trim()));
        }
        for (String name : List.of("app1", "app2", "app3")) {
            if (!appUrls.containsKey(name)) throw new IllegalArgumentException("--apps must name app1, app2 and app3");
        }
        return new Options(List.copyOf(new LinkedHashSet<>(scenarios)), strip(lb), stats, appUrls, out, rate, seconds, slowMs);
    }

    private static String strip(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    // ------------------------------------------------------------------ the run

    private int runAll() throws Exception {
        System.out.println("M3 lab recorder: balance and cache");
        System.out.printf("  balancer   %s (HAProxy stats %s)%n", o.lb(), o.stats());
        System.out.printf("  instances  %s%n", String.join(", ", o.apps().entrySet().stream().map(e -> e.getKey() + " " + e.getValue()).toList()));
        System.out.printf("  load       %.0f requests a second, %d s per measured period, open loop, Java %s%n%n", o.rate(), o.seconds(), Runtime.version());
        if (!ready()) return 1;
        for (String s : o.scenarios()) {
            List<Row> rows = switch (s) {
                case "lb" -> lb();
                case "kill" -> List.of(kill());
                case "cache" -> cache();
                case "stampede" -> List.of(stampede("stampede", o.apps().get("app1"), List.of("app1"),
                        "1000 simultaneous reads of menu:42 on app1"),
                        stampede("stampede-lb", o.lb(), List.of("app1", "app2", "app3"),
                                "the same through HAProxy to three instances"));
                default -> throw new IllegalStateException(s);
            };
            if (rows.isEmpty()) return 1;
            ResultsTable.record(o.out(), rows);
        }
        Map<String, Row> all = ResultsTable.read(o.out().resolve("results.csv"));
        System.out.println();
        System.out.println("Recorded in " + o.out().resolve("results.csv") + " and " + o.out().resolve("results.md"));
        for (DoneWhen.Check c : DoneWhen.checks(all)) {
            System.out.printf("  %-9s %s. %s%n", c.met() ? "met" : "not yet", c.condition(), c.evidence());
        }
        return 0;
    }

    /** Waits until every instance answers /health and HAProxy reports none of them DOWN. */
    private boolean ready() throws InterruptedException {
        System.out.print("Waiting for the three instances and HAProxy ...");
        long t0 = System.nanoTime(), deadline = t0 + Duration.ofSeconds(120).toNanos();
        String problem = "";
        while (System.nanoTime() < deadline) {
            problem = notReady();
            if (problem.isEmpty()) break;
            Thread.sleep(500);
        }
        if (!problem.isEmpty()) {
            System.out.println(" not ready after 120 s");
            System.out.println("FAIL: " + problem);
            return false;
        }
        System.out.printf(" ready in %.1f s%n", (System.nanoTime() - t0) / 1e9);
        HaproxyStats st = HaproxyStats.parse(http.get(o.stats()).body());
        for (String backend : List.of("be_rr", "be_catalogue")) {
            System.out.printf("  %-13s %-11s %s%n", backend, st.algo(backend), String.join(", ", st.servers(backend).stream()
                    .map(r -> r.server() + " " + r.status() + (r.check().isEmpty() ? "" : " (" + r.check() + ")")).toList()));
        }
        if (!st.algo("be_catalogue").equals("leastconn")) {
            System.out.println("  note: be_catalogue balances with " + st.algo("be_catalogue") + "; lab step 3 switches it to leastconn");
        }
        if (st.servers("be_catalogue").stream().noneMatch(HaproxyStats.Row::checked)) {
            System.out.println("  note: be_catalogue has no health checks; lab step 4 adds them");
        }
        System.out.println();
        return true;
    }

    private String notReady() {
        for (Map.Entry<String, String> app : o.apps().entrySet()) {
            Http.Response r = http.get(app.getValue() + "/health");
            if (!r.ok()) {
                return app.getKey() + " does not answer at " + app.getValue() + "/health (" + describe(r)
                        + "); start it (docker compose up -d " + app.getKey() + ") and record again";
            }
        }
        Http.Response s = http.get(o.stats());
        if (!s.ok()) return "HAProxy's stats do not answer at " + o.stats() + " (" + describe(s) + ")";
        HaproxyStats st = HaproxyStats.parse(s.body());
        for (String backend : List.of("be_rr", "be_catalogue")) {
            if (st.servers(backend).size() != 3) return "HAProxy has no backend " + backend + " with servers app1, app2 and app3";
            for (HaproxyStats.Row r : st.servers(backend)) {
                if (r.down()) return "HAProxy reports " + backend + "/" + r.server() + " as " + r.status();
            }
        }
        return "";
    }

    private static String describe(Http.Response r) {
        return r.status() == 0 ? r.body() : "HTTP " + r.status();
    }

    // ------------------------------------------------------------------ lb

    private List<Row> lb() throws InterruptedException {
        String app3 = o.apps().get("app3");
        Http.Response slow = http.post(app3 + "/admin/slow?ms=" + o.slowMs());
        if (!slow.ok()) {
            System.out.println("FAIL: app3 refused slow mode (" + describe(slow) + "); the instances need ADMIN_ENABLED=true");
            return List.of();
        }
        System.out.printf("[lb] app3 in slow mode: every menu request waits %d ms first; the cache is bypassed (?cache=off)%n", o.slowMs());
        try {
            return List.of(
                    balance("lb-roundrobin", "be_rr", o.lb() + "/rr/menus/%d?cache=off", "be_rr with app3 slow"),
                    balance("lb-leastconn", "be_catalogue", o.lb() + "/menus/%d?cache=off", "be_catalogue with app3 slow"));
        } finally {
            http.post(app3 + "/admin/slow?ms=0");
        }
    }

    private Row balance(String name, String backend, String url, String description) throws InterruptedException {
        String algo = HaproxyStats.parse(http.get(o.stats()).body()).algo(backend);
        Zipf ids = new Zipf(PostgresMenus.RESTAURANTS, 1.0, 42);
        Load.openLoop(http, i -> url.formatted(ids.next()), o.rate(), Duration.ofSeconds(2), System.nanoTime() + 50_000_000L);
        List<Sample> samples = Load.openLoop(http, i -> url.formatted(ids.next()), o.rate(), Duration.ofSeconds(o.seconds()),
                System.nanoTime() + 50_000_000L);
        Percentiles p = new Percentiles(samples);
        Map<String, Integer> by = byInstance(samples);
        double slowShare = 100.0 * by.getOrDefault("app3", 0) / samples.size();
        long errors = samples.stream().filter(s -> !s.ok()).count();
        System.out.printf("  %-14s %-13s %-11s %,d requests, %d errors, p50 %.1f ms, p95 %.1f ms, p99 %.1f ms; app3 answered %.1f%%%n",
                name, backend, algo, samples.size(), errors, p.ms(50), p.ms(95), p.ms(99), slowShare);
        return base(name, description, samples, p).with("backend", backend).with("algorithm", algo)
                .with("slow_share_pct", slowShare).with("by_instance", byText(by));
    }

    // ------------------------------------------------------------------ kill

    private Row kill() throws InterruptedException {
        String app2 = o.apps().get("app2");
        int seconds = 2 * o.seconds();
        long killAfter = Duration.ofSeconds(5).toNanos();
        System.out.printf("[kill] be_catalogue (%s) for %d s; app2 is killed (POST /admin/crash) %d s in%n",
                HaproxyStats.parse(http.get(o.stats()).body()).algo("be_catalogue"), seconds, killAfter / 1_000_000_000L);
        Zipf ids = new Zipf(PostgresMenus.RESTAURANTS, 1.0, 7);
        long start = System.nanoTime() + 100_000_000L;
        AtomicLong killed = new AtomicLong(-1), down = new AtomicLong(-1);
        Thread killer = Thread.ofVirtual().start(() -> {
            Load.sleepUntil(start + killAfter);
            Http.Response r = http.post(app2 + "/admin/crash");
            killed.set(System.nanoTime() - start);
            if (r.status() != 202) System.out.println("  the crash request answered " + describe(r));
        });
        Thread poller = Thread.ofVirtual().start(() -> {
            while (!Thread.currentThread().isInterrupted()) {
                long now = System.nanoTime() - start;
                if (killed.get() >= 0 && down.get() < 0) {
                    HaproxyStats st = HaproxyStats.parse(http.get(o.stats()).body());
                    if (st.server("be_catalogue", "app2").map(HaproxyStats.Row::down).orElse(false)) down.set(now);
                }
                try {
                    Thread.sleep(100);
                } catch (InterruptedException e) {
                    return;
                }
            }
        });
        List<Sample> samples = Load.openLoop(http, i -> o.lb() + "/menus/" + ids.next(), o.rate(), Duration.ofSeconds(seconds), start);
        killer.join();
        poller.interrupt();
        poller.join();
        KillTimeline timeline = new KillTimeline(killed.get(), down.get());
        KillTimeline.Counts c = timeline.classify(samples);
        Percentiles p = new Percentiles(samples);
        long errors = samples.stream().filter(s -> !s.ok()).count();
        System.out.printf("  %,d requests, %d errors, p50 %.1f ms, p95 %.1f ms, p99 %.1f ms%n", samples.size(), errors, p.ms(50), p.ms(95), p.ms(99));
        System.out.printf("  app2 killed at %.1f s; %s%n", killed.get() / 1e9, timeline.detected()
                ? String.format("HAProxy reported it DOWN at %.1f s (%.1f s later)", down.get() / 1e9, (down.get() - killed.get()) / 1e9)
                : "HAProxy never reported it DOWN (no health checks?)");
        if (timeline.detected()) {
            System.out.printf("  errors: %d before the kill, %d between the kill and DOWN, %d of %,d requests after DOWN%n",
                    c.errorsBeforeKill(), c.errorsInWindow(), c.errorsAfterDown(), c.afterDown());
        } else {
            System.out.printf("  errors: %d before the kill, %d of the %,d requests after the kill%n",
                    c.errorsBeforeKill(), c.errorsAfterDown(), c.afterDown());
        }
        System.out.println("  app2 is down now: start it again with `docker compose up -d app2` before you record anything else");
        Row row = base("kill", "be_catalogue while app2 is killed", samples, p).with("backend", "be_catalogue")
                .with("algorithm", HaproxyStats.parse(http.get(o.stats()).body()).algo("be_catalogue"))
                .with("killed_at_s", killed.get() / 1e9).with("errors_in_window", c.errorsInWindow())
                .with("requests_after_down", c.afterDown()).with("errors_after_down", c.errorsAfterDown())
                .with("by_instance", byText(byInstance(samples)));
        if (timeline.detected()) row.with("down_at_s", down.get() / 1e9);
        return row;
    }

    // ------------------------------------------------------------------ cache

    private List<Row> cache() throws InterruptedException {
        System.out.println("[cache] the same reads through be_catalogue, first bypassing the cache, then through it");
        Zipf ids = new Zipf(PostgresMenus.RESTAURANTS, 1.0, 11);
        String nocacheUrl = o.lb() + "/menus/%d?cache=off", cachedUrl = o.lb() + "/menus/%d";
        Load.openLoop(http, i -> nocacheUrl.formatted(ids.next()), o.rate(), Duration.ofSeconds(2), System.nanoTime() + 50_000_000L);
        long before = menuLoads(List.of("app1", "app2", "app3"));
        List<Sample> nocache = Load.openLoop(http, i -> nocacheUrl.formatted(ids.next()), o.rate(), Duration.ofSeconds(o.seconds()),
                System.nanoTime() + 50_000_000L);
        long nocacheLoads = menuLoads(List.of("app1", "app2", "app3")) - before;
        Percentiles pn = new Percentiles(nocache);
        System.out.printf("  %-9s %,d requests, %d errors, p50 %.1f ms, p95 %.1f ms, p99 %.1f ms, %,d database calls%n", "nocache",
                nocache.size(), errors(nocache), pn.ms(50), pn.ms(95), pn.ms(99), nocacheLoads);

        // Warm the cache with every menu, as you would before the innings break (lesson 3.5, cold starts).
        Load.openLoop(http, i -> cachedUrl.formatted(i + 1), 1_000, Duration.ofSeconds(2), System.nanoTime() + 50_000_000L);
        Load.openLoop(http, i -> cachedUrl.formatted(ids.next()), o.rate(), Duration.ofSeconds(2), System.nanoTime() + 50_000_000L);
        before = menuLoads(List.of("app1", "app2", "app3"));
        List<Sample> cached = Load.openLoop(http, i -> cachedUrl.formatted(ids.next()), o.rate(), Duration.ofSeconds(o.seconds()),
                System.nanoTime() + 50_000_000L);
        long cachedLoads = menuLoads(List.of("app1", "app2", "app3")) - before;
        Percentiles pc = new Percentiles(cached);
        double hitRatio = 100.0 * (cached.size() - cachedLoads) / cached.size();
        System.out.printf("  %-9s %,d requests, %d errors, p50 %.1f ms, p95 %.1f ms, p99 %.1f ms, %,d database calls (hit ratio %.1f%%)%n",
                "cached", cached.size(), errors(cached), pc.ms(50), pc.ms(95), pc.ms(99), cachedLoads, hitRatio);
        double without = Math.round(pn.ms(95) * 10) / 10.0, with = Math.round(pc.ms(95) * 10) / 10.0;  // as recorded
        System.out.printf("  p95 without the cache ÷ p95 with it = %.1f ÷ %.1f = %.1f%n", without, with, with > 0 ? without / with : 0);
        return List.of(
                base("nocache", "be_catalogue with ?cache=off", nocache, pn).with("backend", "be_catalogue").with("db_calls", nocacheLoads)
                        .with("hit_ratio_pct", 0.0).with("by_instance", byText(byInstance(nocache))),
                base("cached", "be_catalogue through Valkey", cached, pc).with("backend", "be_catalogue").with("db_calls", cachedLoads)
                        .with("hit_ratio_pct", hitRatio).with("by_instance", byText(byInstance(cached))));
    }

    // ------------------------------------------------------------------ stampede

    private Row stampede(String name, String base, List<String> counted, String description) {
        System.out.printf("[%s] %s%n", name, name.equals("stampede")
                ? "1,000 open connections to app1; menu:42 changes price; all 1,000 read it at the same moment"
                : "the same replay through HAProxy, which spreads the 1,000 reads over the three instances");
        Load.burst(http, base + "/health", STAMPEDE);                 // open the connections first
        Http.Response menu = http.get(base + "/menus/" + HOT_MENU);    // cached, if there is a cache
        long price = Json.number(menu.body(), "pricePaise").orElse(10_900);
        long newPrice = price >= 990_000 ? 10_900 : price + 100;
        Http.Response change = http.put(base + "/menus/" + HOT_MENU + "/items/1/price", "{\"pricePaise\":" + newPrice + "}");
        long version = Json.number(change.body(), "version").orElse(Long.MAX_VALUE);
        if (!change.ok()) System.out.println("  the price change answered " + describe(change));
        long before = menuLoads(counted);
        List<Sample> samples = Load.burst(http, base + "/menus/" + HOT_MENU, STAMPEDE);
        long loads = menuLoads(counted) - before;
        long stale = samples.stream().filter(s -> s.ok() && s.version() < version).count();
        Percentiles p = new Percentiles(samples);
        System.out.printf("  dish 1 of menu:42 now costs ₹%d.%02d (menu version %d)%n", newPrice / 100, newPrice % 100, version);
        System.out.printf("  %,d requests, %d errors, p50 %.1f ms, p95 %.1f ms, p99 %.1f ms, max %.1f ms; %d database call%s, %d stale menus%n",
                samples.size(), errors(samples), p.ms(50), p.ms(95), p.ms(99), p.maxMs(), loads, loads == 1 ? "" : "s", stale);
        return base(name, description, samples, p).with("backend", name.equals("stampede") ? "app1" : "be_catalogue")
                .with("db_calls", loads).with("stale", stale).with("by_instance", byText(byInstance(samples)));
    }

    // ------------------------------------------------------------------ helpers

    private Row base(String name, String description, List<Sample> samples, Percentiles p) {
        return Row.of(name).with("description", description).with("rate", name.startsWith("stampede") ? "" : String.format("%.0f", o.rate()))
                .with("requests", samples.size()).with("errors", errors(samples))
                .with("p50_ms", p.ms(50)).with("p95_ms", p.ms(95)).with("p99_ms", p.ms(99)).with("max_ms", p.maxMs())
                .with("recorded_at", Instant.now().truncatedTo(ChronoUnit.SECONDS));
    }

    private static long errors(List<Sample> samples) {
        return samples.stream().filter(s -> !s.ok()).count();
    }

    private long menuLoads(List<String> apps) {
        long sum = 0;
        for (String app : apps) {
            Http.Response r = http.get(o.apps().get(app) + "/stats");
            if (r.ok()) sum += Json.number(r.body(), "menuLoads").orElse(0);
        }
        return sum;
    }

    private static Map<String, Integer> byInstance(List<Sample> samples) {
        Map<String, Integer> by = new TreeMap<>();
        for (Sample s : samples) by.merge(s.ok() ? s.instance() : "failed", 1, Integer::sum);
        return by;
    }

    private static String byText(Map<String, Integer> by) {
        return String.join(" ", by.entrySet().stream().map(e -> e.getKey() + "=" + e.getValue()).toList());
    }
}
