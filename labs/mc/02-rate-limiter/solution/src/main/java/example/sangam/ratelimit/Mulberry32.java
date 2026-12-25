package example.sangam.ratelimit;

/**
 * mulberry32, the seeded generator the course's JavaScript models use ({@code SDModels.core.rng}); here only to
 * produce the same request traces as the rate-limiter widget in {@link LimiterModelDump}.
 */
final class Mulberry32 {
    private int state;

    Mulberry32(int seed) {
        this.state = seed;
    }

    int nextInt() {
        state += 0x6D2B79F5;
        int t = state;
        t = (t ^ (t >>> 15)) * (t | 1);
        t ^= t + (t ^ (t >>> 7)) * (t | 61);
        return t ^ (t >>> 14);
    }

    /** A double in [0, 1): the next 32 bits divided by 2^32. */
    double nextDouble() {
        return Integer.toUnsignedLong(nextInt()) / 4294967296.0;
    }
}
