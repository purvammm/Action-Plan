package in.rasoirush.checkout;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import in.rasoirush.checkout.order.OrderRequest;
import in.rasoirush.checkout.order.OrderService;
import in.rasoirush.checkout.timing.MethodTimings;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class TimingAspectTest {

    private static final OrderRequest ANANYA = new OrderRequest("RR-PNQ-2027-000123", "Ananya", new BigDecimal("187.75"));

    @Test
    void aCallThroughTheProxyIsTimedOnceAndSoIsThePaySetuCallInsideIt() {
        try (var context = Contexts.start("dev")) {
            context.getBean(OrderService.class).place(ANANYA);

            MethodTimings timings = context.getBean(MethodTimings.class);
            assertThat(timings.count("OrderService.place")).isEqualTo(1);
            // OrderService calls PaySetu through the PaySetuClient proxy: another bean, so it is timed too
            assertThat(timings.count("FakePaySetuClient.collect")).isEqualTo(1);
        }
    }

    @Test
    void aFailedCallIsRecordedAndTheExceptionStillReachesTheCaller() {
        try (var context = Contexts.start("dev")) {
            OrderRequest broken = new OrderRequest("RR-PNQ-2027-000124", "Ananya", new BigDecimal("-1.00"));

            assertThatThrownBy(() -> context.getBean(OrderService.class).place(broken))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("amount must be positive");
            MethodTimings timings = context.getBean(MethodTimings.class);
            assertThat(timings.count("OrderService.place")).isEqualTo(1);
            assertThat(timings.failures("OrderService.place")).isEqualTo(1);
        }
    }

    @Test
    void theAdviceReturnsTheMethodsResult() {
        try (var context = Contexts.start("dev")) {
            assertThat(context.getBean(OrderService.class).place(ANANYA)).isEqualTo("FAKE-000123");
        }
    }
}
