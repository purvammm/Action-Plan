package example.sangam.ratelimit;

import java.util.ArrayList;
import java.util.List;

/**
 * Seeded request traces, identical to {@code SDModels.limiter.trace} in the course's JavaScript. Per request one
 * random draw sets the time step and one picks the key:
 * <ul>
 *   <li>steady: t += 1 + floor(u × 2 × (1000 / rate));</li>
 *   <li>bursty: t += 1 + floor(u × 2 × burstGapMs) inside a burst, and quietMs + floor(u × quietMs) before each new burst;</li>
 *   <li>edge: burst c straddles the window edge b = (2c + 1) × windowMs, and its j-th request is at
 *       max(previous t, b + (j − floor(burstSize / 2)) × burstGapMs + floor(u × burstGapMs));</li>
 *   <li>key = "key-" + (1 + floor(u × keys)).</li>
 * </ul>
 */
public final class Trace {
    /** One request: its number (from 1), time in ms and key. */
    public record Request(int i, long t, String key) {
    }

    /** The trace settings, named as in the JavaScript model. */
    public record Settings(String pattern, int count, double rate, int burstSize, int burstGapMs, int quietMs, long windowMs, int keys) {
    }

    private Trace() {
    }

    public static List<Request> generate(int seed, Settings s) {
        Mulberry32 r = new Mulberry32(seed);
        List<Request> out = new ArrayList<>(s.count());
        long t = 0;
        int half = s.burstSize() / 2;
        for (int i = 0; i < s.count(); i++) {
            switch (s.pattern()) {
                case "steady" -> t += 1 + (long) Math.floor(r.nextDouble() * 2 * (1000 / s.rate()));
                case "bursty" -> t += (i > 0 && i % s.burstSize() == 0)
                        ? s.quietMs() + (long) Math.floor(r.nextDouble() * s.quietMs())
                        : 1 + (long) Math.floor(r.nextDouble() * 2 * s.burstGapMs());
                case "edge" -> {
                    long cycle = i / s.burstSize();
                    long j = i % s.burstSize();
                    t = Math.max(t, (2 * cycle + 1) * s.windowMs() + (j - half) * s.burstGapMs() + (long) Math.floor(r.nextDouble() * s.burstGapMs()));
                }
                default -> throw new IllegalArgumentException("unknown trace pattern " + s.pattern());
            }
            String key = "key-" + (1 + (int) Math.floor(r.nextDouble() * s.keys()));
            out.add(new Request(i + 1, t, key));
        }
        return out;
    }
}
