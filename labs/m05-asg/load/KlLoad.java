import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.atomic.LongAdder;

/**
 * KlLoad: the Module 5 lab's load generator and roll-out probe. Java 25, no build step and no libraries:
 *
 * <pre>
 *   java load/KlLoad.java --url "http://$ALB_DNS/api/work?ms=100" --rate 30 --minutes 8   # CPU load for scale-out
 *   java load/KlLoad.java --url "http://$ALB_DNS/api/info" --rate 5 --minutes 15          # probe during a refresh
 * </pre>
 *
 * It sends requests at a fixed rate (an open loop: a slow answer never slows the sending, which is how real
 * users behave), prints one line per interval (requests, status classes, latency percentiles and the
 * X-KL-Version values that answered) and a summary. Exit code 1 if any request got a 5xx or no answer at all.
 * Options: --url (required), --rate per second (default 10), --seconds or --minutes (default 60 seconds),
 * --every seconds between lines (default 10), --timeout seconds per request (default 10).
 */
public final class KlLoad {

    /** Counts for one reporting interval, or for the whole run. */
    static final class Stats {
        final LongAdder sent = new LongAdder();
        final LongAdder ok = new LongAdder();
        final LongAdder client = new LongAdder();
        final LongAdder server = new LongAdder();
        final LongAdder failed = new LongAdder();
        final ConcurrentLinkedQueue<Long> latencies = new ConcurrentLinkedQueue<>();
        final ConcurrentHashMap<String, LongAdder> versions = new ConcurrentHashMap<>();
        final ConcurrentHashMap<String, LongAdder> errors = new ConcurrentHashMap<>();

        void record(int status, long millis, String version) {
            if (status >= 500) server.increment();
            else if (status >= 400) client.increment();
            else ok.increment();
            latencies.add(millis);
            versions.computeIfAbsent(version, v -> new LongAdder()).increment();
        }

        void fail(Throwable t) {
            failed.increment();
            Throwable cause = t;   // sendAsync wraps the real error in a CompletionException
            while (cause instanceof CompletionException && cause.getCause() != null) cause = cause.getCause();
            errors.computeIfAbsent(cause.getClass().getSimpleName(), e -> new LongAdder()).increment();
        }

        String line() {
            List<Long> sorted = new ArrayList<>(latencies);
            Collections.sort(sorted);
            return String.format("sent %d  2xx %d  4xx %d  5xx %d  no answer %d  p50 %s  p95 %s  versions %s",
                    sent.sum(), ok.sum(), client.sum(), server.sum(), failed.sum(),
                    pct(sorted, 50), pct(sorted, 95), counts(versions));
        }
    }

    static String pct(List<Long> sorted, int p) {
        if (sorted.isEmpty()) return "-";
        int i = (int) Math.ceil(p / 100.0 * sorted.size()) - 1;
        return sorted.get(Math.max(0, i)) + " ms";
    }

    static String counts(Map<String, LongAdder> map) {
        if (map.isEmpty()) return "-";
        StringBuilder sb = new StringBuilder();
        new TreeMap<>(map).forEach((k, v) -> sb.append(sb.isEmpty() ? "" : " ").append(k).append('=').append(v.sum()));
        return sb.toString();
    }

    static Map<String, String> parse(String[] args) {
        Map<String, String> options = new TreeMap<>();
        for (int i = 0; i < args.length; i++) {
            if (!args[i].startsWith("--") || i + 1 >= args.length) usage("unexpected argument " + args[i]);
            options.put(args[i].substring(2), args[++i]);
        }
        if (!options.containsKey("url")) usage("--url is required");
        return options;
    }

    static void usage(String problem) {
        System.err.println("KlLoad: " + problem);
        System.err.println("usage: java KlLoad.java --url URL [--rate 10] [--seconds 60 | --minutes 1] [--every 10] [--timeout 10]");
        System.exit(2);
    }

    public static void main(String[] args) throws Exception {
        Map<String, String> o = parse(args);
        URI uri = URI.create(o.get("url"));
        double rate = Double.parseDouble(o.getOrDefault("rate", "10"));
        long seconds = o.containsKey("minutes")
                ? Math.round(Double.parseDouble(o.get("minutes")) * 60)
                : Long.parseLong(o.getOrDefault("seconds", "60"));
        int every = Integer.parseInt(o.getOrDefault("every", "10"));
        Duration timeout = Duration.ofSeconds(Long.parseLong(o.getOrDefault("timeout", "10")));
        if (rate <= 0 || rate > 2000 || seconds <= 0 || every <= 0) usage("rate must be 0-2000 per second; durations must be positive");

        HttpClient http = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(5))
                .executor(Executors.newVirtualThreadPerTaskExecutor())
                .build();
        HttpRequest request = HttpRequest.newBuilder(uri).timeout(timeout).header("User-Agent", "kl-load/1.0").GET().build();

        Stats total = new Stats();
        AtomicReference<Stats> window = new AtomicReference<>(new Stats());
        DateTimeFormatter hms = DateTimeFormatter.ofPattern("HH:mm:ss");
        System.out.printf("KlLoad: GET %s at %.1f requests per second for %d s%n", uri, rate, seconds);

        // Each line counts the requests sent and the answers received during its interval.
        ScheduledExecutorService sender = Executors.newSingleThreadScheduledExecutor();
        sender.scheduleAtFixedRate(() -> {
            window.get().sent.increment();
            total.sent.increment();
            long start = System.nanoTime();
            http.sendAsync(request, HttpResponse.BodyHandlers.discarding()).whenComplete((response, error) -> {
                if (error != null) {
                    window.get().fail(error);
                    total.fail(error);
                    return;
                }
                long millis = (System.nanoTime() - start) / 1_000_000;
                String version = response.headers().firstValue("X-KL-Version").orElse("none");
                window.get().record(response.statusCode(), millis, version);
                total.record(response.statusCode(), millis, version);
            });
        }, 0, Math.max(1, Math.round(1_000_000_000L / rate)), TimeUnit.NANOSECONDS);

        long begin = System.nanoTime();
        long end = begin + seconds * 1_000_000_000L;
        for (long next = begin + every * 1_000_000_000L; ; next += every * 1_000_000_000L) {
            long until = Math.min(next, end);
            long millis = (until - System.nanoTime()) / 1_000_000;
            if (millis > 0) Thread.sleep(millis);
            Stats done = window.getAndSet(new Stats());
            System.out.printf("%s  %s%n", LocalTime.now().format(hms), done.line());
            if (until >= end) break;
        }
        sender.shutdownNow();
        // Give requests that are still in flight time to finish, then report everything.
        long grace = System.nanoTime() + timeout.toNanos();
        while (total.ok.sum() + total.client.sum() + total.server.sum() + total.failed.sum() < total.sent.sum()
                && System.nanoTime() < grace) {
            Thread.sleep(100);
        }
        long unanswered = total.sent.sum() - (total.ok.sum() + total.client.sum() + total.server.sum() + total.failed.sum());
        System.out.printf("Total: %s%n", total.line());
        if (!total.errors.isEmpty()) System.out.printf("No answer, by cause: %s%n", counts(total.errors));
        if (unanswered > 0) System.out.printf("Still waiting for %d request(s) when the run ended%n", unanswered);
        long bad = total.server.sum() + total.failed.sum();
        System.out.printf("5xx or no answer: %d%n", bad);
        System.exit(bad == 0 ? 0 : 1);
    }

    private KlLoad() { }
}
