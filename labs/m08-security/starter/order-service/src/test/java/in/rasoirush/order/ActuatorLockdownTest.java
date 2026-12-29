package in.rasoirush.order;

import static in.rasoirush.testing.TestIssuer.ANANYA;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import in.rasoirush.testing.TestIssuer;

/** The Actuator in its own chain: health for the load balancer, everything else for operators only. */
@OrderServiceTest
class ActuatorLockdownTest {

    static final String KAVYA = "4a2c9e10-7f3b-4d5a-b6c8-0d1e2f3a4b5c";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    TestIssuer keycloak;

    @Test
    void healthIsOpenButShowsNoDetails() {
        MvcTestResult health = SecurityReport.print("anonymous GET /actuator/health", mvc.get().uri("/actuator/health").exchange());

        assertThat(health).hasStatusOk().bodyJson().extractingPath("$.status").isEqualTo("UP");
        assertThat(health).bodyJson().doesNotHavePath("$.components");
    }

    @Test
    void aCustomerCannotReadTheEnvironment() {
        String token = keycloak.token(ANANYA).sign();

        MvcTestResult result = SecurityReport.print("ananya GET /actuator/env",
                mvc.get().uri("/actuator/env").header(HttpHeaders.AUTHORIZATION, "Bearer " + token).exchange());

        assertThat(result).hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void anOperatorReadsTheEnvironmentWithValuesMasked() {
        // Kavya is on call: realm role "ops". The lab realm has no such user, so the test mints her token.
        String token = keycloak.token(KAVYA).roles("ops").claim("preferred_username", "kavya").sign();

        MvcTestResult result = SecurityReport.print("kavya (ops) GET env spring.datasource.password",
                mvc.get().uri("/actuator/env/spring.datasource.password").header(HttpHeaders.AUTHORIZATION, "Bearer " + token).exchange());

        assertThat(result).hasStatusOk().bodyJson().extractingPath("$.property.value").isEqualTo("******");
    }
}
