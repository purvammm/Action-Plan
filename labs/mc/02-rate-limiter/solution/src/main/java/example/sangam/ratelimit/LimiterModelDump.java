package example.sangam.ratelimit;

import java.time.Clock;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * Prints JSON with every limiter's decisions ("1" allowed, "0" rejected) on seeded traces, with each case's
 * parameters, so {@code node tools/compare-models.mjs} can replay the same traces through the course's
 * rate-limiter widget ({@code SDModels.limiter}) and compare decision by decision. Each key gets its own limiter.
 *
 * <pre>./mvnw -q exec:java -Dexec.mainClass=example.sangam.ratelimit.LimiterModelDump</pre>
 */
public final class LimiterModelDump {
    private LimiterModelDump() {
    }

    /** The limiter parameters, named as in the JavaScript model. */
    record Limits(int limit, long windowMs, double capacity, double refill) {
    }

    static Map<String, Function<Clock, RateLimiter>> algorithms(Limits p) {
        Map<String, Function<Clock, RateLimiter>> a = new LinkedHashMap<>();
        a.put("token-bucket", c -> new TokenBucket(p.capacity(), p.refill(), c));
        a.put("leaky-bucket", c -> new LeakyBucket(p.capacity(), p.refill(), c));
        a.put("fixed-window", c -> new FixedWindow(p.limit(), p.windowMs(), c));
        a.put("sliding-log", c -> new SlidingLog(p.limit(), p.windowMs(), c));
        a.put("sliding-window-counter", c -> new SlidingWindowCounter(p.limit(), p.windowMs(), c));
        return a;
    }

    /** Replays the trace through one algorithm with a manual clock: the decisions as a string of 1 and 0. */
    static String decide(Function<Clock, RateLimiter> make, List<Trace.Request> trace) {
        ManualClock clock = new ManualClock(0);
        Map<String, RateLimiter> perKey = new HashMap<>();
        StringBuilder sb = new StringBuilder(trace.size());
        for (Trace.Request r : trace) {
            clock.setMillis(r.t());
            RateLimiter l = perKey.computeIfAbsent(r.key(), k -> make.apply(clock));
            sb.append(l.tryAcquire() ? '1' : '0');
        }
        return sb.toString();
    }

    public static void main(String[] args) {
        List<Object> cases = new ArrayList<>();
        cases.add(dumpCase("edge bursts, 10 a second", 21, new Trace.Settings("edge", 160, 15, 16, 10, 1500, 1000, 1), new Limits(10, 1000, 10, 10)));
        cases.add(dumpCase("steady 15 a second, limit 10", 22, new Trace.Settings("steady", 400, 15, 16, 10, 1500, 1000, 1), new Limits(10, 1000, 10, 10)));
        cases.add(dumpCase("bursts of 25, limit 20", 23, new Trace.Settings("bursty", 400, 15, 25, 8, 1200, 1000, 1), new Limits(20, 1000, 20, 20)));
        cases.add(dumpCase("five keys, fractional refill", 24, new Trace.Settings("bursty", 1000, 15, 30, 5, 800, 500, 5), new Limits(10, 500, 5, 2.5)));
        cases.add(dumpCase("steady 7.3 a second, odd numbers", 25, new Trace.Settings("steady", 600, 7.3, 16, 10, 1500, 700, 2), new Limits(3, 700, 2.5, 1.7)));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("generator", LimiterModelDump.class.getName());
        out.put("limiter", cases);
        System.out.println(Json.write(out));
    }

    static Map<String, Object> dumpCase(String name, int seed, Trace.Settings s, Limits p) {
        List<Trace.Request> trace = Trace.generate(seed, s);
        Map<String, Object> result = new LinkedHashMap<>();
        algorithms(p).forEach((alg, make) -> result.put(alg, decide(make, trace)));
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("seed", seed);
        params.put("trace", s.pattern());
        params.put("count", s.count());
        params.put("rate", s.rate());
        params.put("burstSize", s.burstSize());
        params.put("burstGapMs", s.burstGapMs());
        params.put("quietMs", s.quietMs());
        params.put("windowMs", s.windowMs());
        params.put("keys", s.keys());
        params.put("limit", p.limit());
        params.put("capacity", p.capacity());
        params.put("refill", p.refill());
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("name", name);
        c.put("params", params);
        c.put("result", result);
        return c;
    }
}
