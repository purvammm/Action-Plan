package in.rasoirush.checkout;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import in.rasoirush.checkout.payment.PaySetuClient;
import in.rasoirush.checkout.timing.MethodTimings;

import java.math.BigDecimal;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.aop.support.AopUtils;
import org.springframework.beans.factory.NoSuchBeanDefinitionException;
import org.springframework.beans.factory.UnsatisfiedDependencyException;

class ProfilesTest {

    private static final BigDecimal AMOUNT = new BigDecimal("187.75");

    @Test
    void devUsesTheFakePaySetuClient() {
        try (var context = Contexts.start("dev")) {
            PaySetuClient paySetu = context.getBean(PaySetuClient.class);
            assertThat(AopUtils.getTargetClass(paySetu).getSimpleName()).isEqualTo("FakePaySetuClient");
            assertThat(paySetu.collect("RR-PNQ-2027-000123", AMOUNT)).isEqualTo("FAKE-000123");
        }
    }

    @Test
    void perfUsesTheStubThatAnswersAfterADelay() {
        try (var context = Contexts.start(Map.of("rasoi.paysetu.stub-delay-ms", "150"), "perf")) {
            PaySetuClient paySetu = context.getBean(PaySetuClient.class);
            assertThat(AopUtils.getTargetClass(paySetu).getSimpleName()).isEqualTo("DelayedPaySetuClient");
            assertThat(paySetu.collect("RR-PNQ-2027-000123", AMOUNT)).isEqualTo("STUB-000123");

            MethodTimings timings = context.getBean(MethodTimings.class);
            assertThat(timings.count("DelayedPaySetuClient.collect")).isEqualTo(1);
            assertThat(timings.totalMillis("DelayedPaySetuClient.collect")).isGreaterThanOrEqualTo(150);
        }
    }

    @Test
    void withoutAProfileTheContextRefusesToStart() {
        // the fake and the stub are guarded by positive profiles, so nothing fills the slot
        assertThatThrownBy(Contexts::start)
                .isInstanceOf(UnsatisfiedDependencyException.class)
                .hasMessageContaining("PaySetuClient")
                .hasRootCauseInstanceOf(NoSuchBeanDefinitionException.class);
    }
}
