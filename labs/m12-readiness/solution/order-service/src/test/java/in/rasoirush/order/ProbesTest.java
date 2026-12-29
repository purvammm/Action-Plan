package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.health.actuate.endpoint.HealthEndpointGroups;

/** Probes: a slow database must take pods out of the Service, never restart them all. */
class ProbesTest extends OrderServiceTest {

    @Autowired
    HealthEndpointGroups groups;

    @Test
    void livenessChecksTheProcessOnly() {
        assertThat(groups.get("liveness").isMember("db")).as("PostgreSQL in the liveness probe").isFalse();
        assertThat(mvc.get().uri("/actuator/health/liveness")).hasStatusOk();
    }

    @Test
    void readinessWaitsForTheDatabase() {
        assertThat(groups.get("readiness").isMember("db")).as("PostgreSQL in the readiness probe").isTrue();
        assertThat(mvc.get().uri("/actuator/health/readiness")).hasStatusOk();
    }
}
