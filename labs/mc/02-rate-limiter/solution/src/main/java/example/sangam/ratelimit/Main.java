package example.sangam.ratelimit;

/**
 * A short demo: one SangamLink API key sends 20 requests 10 ms apart from 900 ms, across the window edge at
 * 1,000 ms, and five more at 2,500 ms. Every limiter allows 10 a second (the buckets hold 10 and refill 10 a second).
 *
 * <pre>./mvnw -q exec:java</pre>
 */
public final class Main {
    private Main() {
    }

    public static void main(String[] args) {
        ManualClock clock = new ManualClock(0);
        RateLimiter[] limiters = {
            new TokenBucket(10, 10, clock), new LeakyBucket(10, 10, clock), new FixedWindow(10, 1000, clock),
            new SlidingLog(10, 1000, clock), new SlidingWindowCounter(10, 1000, clock),
        };
        String[] names = {"token bucket", "leaky bucket", "fixed window", "sliding log", "sliding counter"};
        StringBuilder[] rows = new StringBuilder[limiters.length];
        for (int i = 0; i < rows.length; i++) {
            rows[i] = new StringBuilder();
        }
        for (int n = 0; n < 25; n++) {
            clock.setMillis(n < 20 ? 900 + 10L * n : 2500 + 10L * (n - 20));
            for (int i = 0; i < limiters.length; i++) {
                rows[i].append(limiters[i].tryAcquire() ? '+' : '.');
            }
        }
        System.out.println("+ allowed, . rejected. Requests 1-20 every 10 ms from 900 ms; 21-25 from 2,500 ms.");
        for (int i = 0; i < limiters.length; i++) {
            long ok = rows[i].chars().limit(20).filter(c -> c == '+').count();
            System.out.printf("  %-16s %s %s   %2d of the first 20%n", names[i], rows[i].substring(0, 20), rows[i].substring(20), ok);
        }
        System.out.println("The fixed window allows all 20 because they straddle its edge at 1,000 ms: twice the limit in 200 ms.");
    }
}
