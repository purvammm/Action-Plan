package example.sangam.lru;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class LruModelDumpTest {

    @Test
    void theOperationStreamMatchesTheCacheSimulator() {
        // SDModels.cache.ops(1, { count: 5 }) with its defaults: 50 keys, 60% gets, skewed.
        List<LruModelDump.Op> ops = LruModelDump.operations(1, 5, 50, 0.6, true);
        assertThat(ops).containsExactly(
                new LruModelDump.Op(false, "k0"), new LruModelDump.Op(true, "k48"), new LruModelDump.Op(false, "k3"),
                new LruModelDump.Op(false, "k25"), new LruModelDump.Op(true, "k49"));
    }

    @Test
    void mulberry32MatchesTheJavaScriptGenerator() {
        Mulberry32 r = new Mulberry32(42);
        assertThat(Integer.toUnsignedLong(r.nextInt())).isEqualTo(2581720956L);
        assertThat(r.nextDouble()).isEqualTo(1925393290L / 4294967296.0);
    }

    @Test
    void aCaseRecordsEvictionsHitsAndTheFinalOrder() {
        var c = LruModelDump.dumpCase("small", 2, 3, 500, 6, 0.5, false);
        assertThat(c).containsKeys("name", "params", "result");
        assertThat(Json.write(c)).contains("\"evictions\"", "\"hits\"", "\"order\"");
    }
}
