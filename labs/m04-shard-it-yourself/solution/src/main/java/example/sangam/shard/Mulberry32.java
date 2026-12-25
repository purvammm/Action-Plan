package example.sangam.shard;

/**
 * mulberry32: a small, fast 32-bit pseudo-random generator with one int of state.
 *
 * <p>The course's JavaScript models use the same algorithm ({@code SDModels.core.rng} in
 * {@code src/shared/models/00-core.js}), so one seed gives the same numbers in both languages. Java's int
 * arithmetic wraps around exactly like JavaScript's {@code Math.imul} and {@code >>> 0}. It is not for security:
 * use {@link java.security.SecureRandom} for tokens and keys.
 */
public final class Mulberry32 {
    private int state;

    public Mulberry32(int seed) {
        this.state = seed;
    }

    /** Seeds from a string as the JavaScript side does: the FNV-1a hash of its UTF-8 bytes. */
    public static Mulberry32 fromString(String seed) {
        return new Mulberry32(Fnv1a.hash32(seed));
    }

    /** The next 32 random bits; read them as unsigned with {@link Integer#toUnsignedLong(int)}. */
    public int nextInt() {
        state += 0x6D2B79F5;
        int t = state;
        t = (t ^ (t >>> 15)) * (t | 1);
        t ^= t + (t ^ (t >>> 7)) * (t | 61);
        return t ^ (t >>> 14);
    }

    /** A double in [0, 1): the next 32 bits divided by 2^32 (exact, so both languages agree). */
    public double nextDouble() {
        return Integer.toUnsignedLong(nextInt()) / 4294967296.0;
    }

    /** An int in [0, bound): floor(nextDouble() × bound), computed as the JavaScript models compute it. */
    public int nextInt(int bound) {
        if (bound <= 0) {
            throw new IllegalArgumentException("bound must be positive, got " + bound);
        }
        return (int) Math.floor(nextDouble() * bound);
    }
}
