package in.seatsaathi.search.lab;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import org.junit.jupiter.api.Test;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;

class ChaosLeakTest {

    @Test
    void offByDefault() {
        var leak = new ChaosLeak("0", "native", new SimpleMeterRegistry());
        leak.leakOnce();
        assertThat(leak.leakedBytes()).isZero();
    }

    @Test
    void leaksATenthOfTheRatePerTick() {
        var meters = new SimpleMeterRegistry();
        var nativeLeak = new ChaosLeak("10", "native", meters);
        var heapLeak = new ChaosLeak("10", "heap", new SimpleMeterRegistry());

        nativeLeak.leakOnce();
        heapLeak.leakOnce();

        assertThat(nativeLeak.leakedBytes()).isEqualTo(1024 * 1024);
        assertThat(heapLeak.leakedBytes()).isEqualTo(1024 * 1024);
        assertThat(meters.get("ss.chaos.leaked").tag("kind", "native").gauge().value()).isEqualTo(1024 * 1024);
    }

    @Test
    void rejectsUnknownKinds() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new ChaosLeak("10", "disk", new SimpleMeterRegistry()))
                .withMessageContaining("SS_CHAOS_LEAK_KIND");
    }
}
