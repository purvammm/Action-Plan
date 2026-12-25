package example.sangam.shard;

import java.nio.charset.StandardCharsets;

/**
 * FNV-1a, 32 bits, over the UTF-8 bytes of a string, plus the MurmurHash3 finaliser.
 *
 * <p>Identical to {@code SDModels.core.hash32} and {@code mix32} in the course's JavaScript. FNV-1a is quick and
 * deterministic across languages, but strings that differ only in their last characters ("A#0", "A#1") hash
 * close together; {@link #mix32(int)} spreads such hashes over the whole 32-bit range.
 */
public final class Fnv1a {
    private static final int OFFSET_BASIS = 0x811C9DC5;
    private static final int PRIME = 0x01000193;

    private Fnv1a() {
    }

    /** The FNV-1a hash; read it as unsigned with {@link Integer#toUnsignedLong(int)}. */
    public static int hash32(String s) {
        int h = OFFSET_BASIS;
        for (byte b : s.getBytes(StandardCharsets.UTF_8)) {
            h ^= (b & 0xFF);
            h *= PRIME;
        }
        return h;
    }

    /** MurmurHash3's 32-bit finaliser: every input bit affects every output bit. */
    public static int mix32(int x) {
        int h = x;
        h ^= h >>> 16;
        h *= 0x85EBCA6B;
        h ^= h >>> 13;
        h *= 0xC2B2AE35;
        h ^= h >>> 16;
        return h;
    }

    /** The unsigned value of {@code hash32(s)}, 0 … 2^32 − 1. */
    public static long unsigned(String s) {
        return Integer.toUnsignedLong(hash32(s));
    }
}
