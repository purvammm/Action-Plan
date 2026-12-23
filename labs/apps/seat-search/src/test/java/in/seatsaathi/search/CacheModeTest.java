package in.seatsaathi.search;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

class CacheModeTest {

    @Test
    void noValkeyHostMeansNoCache() {
        var env = new MockEnvironment().withProperty("spring.data.redis.host", "localhost");
        assertThat(CacheMode.resolve(env)).isEqualTo(CacheMode.NONE);
    }

    @Test
    void aValkeyHostSwitchesTheCacheOn() {
        var env = new MockEnvironment().withProperty("spring.data.redis.host", "valkey");
        assertThat(CacheMode.resolve(env)).isEqualTo(CacheMode.VALKEY);
    }

    @Test
    void seatCacheOverridesTheDefault() {
        var none = new MockEnvironment()
                .withProperty("spring.data.redis.host", "valkey")
                .withProperty("seatsaathi.seat-cache", "none");
        var valkey = new MockEnvironment().withProperty("seatsaathi.seat-cache", "VALKEY");
        assertThat(CacheMode.resolve(none)).isEqualTo(CacheMode.NONE);
        assertThat(CacheMode.resolve(valkey)).isEqualTo(CacheMode.VALKEY);
    }

    @Test
    void rejectsUnknownValues() {
        var env = new MockEnvironment().withProperty("seatsaathi.seat-cache", "redis");
        assertThatIllegalStateException().isThrownBy(() -> CacheMode.resolve(env)).withMessageContaining("SEAT_CACHE");
    }
}
