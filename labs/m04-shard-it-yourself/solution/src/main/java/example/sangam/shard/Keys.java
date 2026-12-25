package example.sangam.shard;

import java.util.ArrayList;
import java.util.List;

/** Seeded test keys, the same in Java and in the course's JavaScript ({@code SDModels.ring.keys}). */
public final class Keys {
    private Keys() {
    }

    /** {@code count} keys "user:&lt;n&gt;" with n = floor(rand × 10,000,000) from mulberry32(seed). */
    public static List<String> seeded(int seed, int count) {
        Mulberry32 rand = new Mulberry32(seed);
        List<String> keys = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            keys.add("user:" + (int) Math.floor(rand.nextDouble() * 10_000_000));
        }
        return keys;
    }
}
