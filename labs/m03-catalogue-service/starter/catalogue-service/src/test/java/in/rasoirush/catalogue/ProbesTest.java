package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import javax.sql.DataSource;

import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** What Kubernetes sees: liveness, readiness and how long a probe may wait for PostgreSQL. */
@CatalogueTest
class ProbesTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    DataSource dataSource;

    @Autowired
    Environment environment;

    @Test
    void readinessIncludesThisPodsDatabase() {
        assertThat(this.mvc.get().uri("/actuator/health/readiness"))
                .hasStatusOk()
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"status": "UP", "components": {"db": {"status": "UP"}, "readinessState": {"status": "UP"}}}""");
    }

    @Test
    void livenessNeverAsksTheDatabase() {
        assertThat(this.mvc.get().uri("/actuator/health/liveness"))
                .hasStatusOk()
                .bodyJson()
                .doesNotHavePath("$.components.db");
    }

    @Test
    void aProbeGivesUpOnPostgresqlWithinTwoSeconds() {
        HikariDataSource hikari = (HikariDataSource) this.dataSource;

        assertThat(Duration.ofMillis(hikari.getConnectionTimeout())).isEqualTo(Duration.ofSeconds(2));
    }

    @Test
    void shutdownLeavesHeadroomBeforeKubernetesKillsThePod() {
        Duration phase = this.environment.getProperty("spring.lifecycle.timeout-per-shutdown-phase", Duration.class,
                Duration.ofSeconds(30));

        assertThat(phase).as("spring.lifecycle.timeout-per-shutdown-phase").isLessThan(Duration.ofSeconds(30));
    }
}
