package example.sangam.shard;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

/** The test vectors also appear in tests/unit/models.test.mjs, so Java and JavaScript agree bit for bit. */
class HashingTest {

    @Test
    void fnv1aMatchesThePublishedVectors() {
        assertThat(Fnv1a.unsigned("")).isEqualTo(0x811C9DC5L);
        assertThat(Fnv1a.unsigned("a")).isEqualTo(0xE40C292CL);
        assertThat(Fnv1a.unsigned("foobar")).isEqualTo(0xBF9CF968L);
    }

    @Test
    void fnv1aHashesUtf8BytesLikeTheJavaScriptModels() {
        assertThat(Fnv1a.unsigned("user:42")).isEqualTo(795573122L);
        assertThat(Fnv1a.unsigned("A#0")).isEqualTo(1416880759L);
        assertThat(Fnv1a.unsigned("नमस्ते")).isEqualTo(538106393L);
        assertThat(Fnv1a.unsigned("€")).isEqualTo(697271083L);
        assertThat(Fnv1a.unsigned("😀")).isEqualTo(866293256L);
    }

    @Test
    void mix32MatchesTheJavaScriptFinaliser() {
        assertThat(Integer.toUnsignedLong(Fnv1a.mix32(0))).isZero();
        assertThat(Integer.toUnsignedLong(Fnv1a.mix32(1))).isEqualTo(1364076727L);
        assertThat(Integer.toUnsignedLong(Fnv1a.mix32(3))).isEqualTo(2247144487L);
        assertThat(ConsistentHashRing.position("A#0")).isEqualTo(2353899868L);
        assertThat(ConsistentHashRing.position("user:42")).isEqualTo(599759890L);
    }

    @Test
    void mulberry32MatchesTheJavaScriptGenerator() {
        assertThat(next5(0)).containsExactly(1144304738L, 1416247L, 958946056L, 627933444L, 2007157716L);
        assertThat(next5(1)).containsExactly(2693262067L, 11749833L, 2265367787L, 4213581821L, 4159151403L);
        assertThat(next5(42)).containsExactly(2581720956L, 1925393290L, 3661312704L, 2876485805L, 750819978L);
        assertThat(next5(-1)).containsExactly(3850105811L, 813802916L, 3073704848L, 4054706436L, 3630262831L);
    }

    @Test
    void mulberry32DoublesAndBoundedIntsMatchToo() {
        Mulberry32 r = new Mulberry32(42);
        assertThat(r.nextDouble()).isEqualTo(0.6011037519201636);
        assertThat(r.nextDouble()).isEqualTo(0.44829055899754167);
        assertThat(r.nextDouble()).isEqualTo(0.8524657934904099);
        Mulberry32 seven = new Mulberry32(7);
        int[] ints = new int[6];
        for (int i = 0; i < ints.length; i++) {
            ints[i] = seven.nextInt(100);
        }
        assertThat(ints).containsExactly(1, 6, 97, 69, 52, 40);
        assertThatThrownBy(() -> seven.nextInt(0)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void stringSeedsUseFnv1a() {
        assertThat(Mulberry32.fromString("sangam").nextInt()).isEqualTo(new Mulberry32(Fnv1a.hash32("sangam")).nextInt());
    }

    @Test
    void seededKeysMatchTheWidget() {
        assertThat(Keys.seeded(42, 3)).containsExactly("user:6011037", "user:4482905", "user:8524657");
    }

    private static long[] next5(int seed) {
        Mulberry32 r = new Mulberry32(seed);
        long[] out = new long[5];
        for (int i = 0; i < out.length; i++) {
            out[i] = Integer.toUnsignedLong(r.nextInt());
        }
        return out;
    }
}
