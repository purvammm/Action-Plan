package example.sangam.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class LimiterModelDumpTest {

    @Test
    void decisionsAreOneCharacterPerRequestAndPerKey() {
        List<Trace.Request> trace = Trace.generate(24, new Trace.Settings("bursty", 300, 15, 30, 5, 800, 500, 5));
        var limits = new LimiterModelDump.Limits(10, 500, 5, 2.5);
        Map<String, java.util.function.Function<java.time.Clock, RateLimiter>> algorithms = LimiterModelDump.algorithms(limits);
        assertThat(algorithms).containsOnlyKeys("token-bucket", "leaky-bucket", "fixed-window", "sliding-log", "sliding-window-counter");
        for (var make : algorithms.values()) {
            assertThat(LimiterModelDump.decide(make, trace)).hasSize(trace.size()).matches("[01]+");
        }
        assertThat(LimiterModelDump.decide(algorithms.get("token-bucket"), trace))
                .isEqualTo(LimiterModelDump.decide(algorithms.get("leaky-bucket"), trace));
    }

    @Test
    void casesCarryTheirParameters() {
        var c = LimiterModelDump.dumpCase("x", 21, new Trace.Settings("edge", 32, 15, 16, 10, 1500, 1000, 1), new LimiterModelDump.Limits(10, 1000, 10, 10));
        assertThat(Json.write(c)).contains("\"params\"", "\"seed\": 21", "\"fixed-window\": \"1111111111111111");
    }
}
