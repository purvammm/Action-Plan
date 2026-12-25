package in.rasoirush.checkout;

import static org.assertj.core.api.Assertions.assertThat;

import in.rasoirush.checkout.order.OrderImporter;
import in.rasoirush.checkout.order.OrderRequest;
import in.rasoirush.checkout.order.OrderService;
import in.rasoirush.checkout.timing.MethodTimings;
import in.rasoirush.fixtures.ShelfAudit;
import in.rasoirush.fixtures.ShelfAuditConfig;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.aop.support.AopUtils;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;

/** Proves which calls pass through the proxy, by counting what the aspect saw. */
class SelfInvocationTest {

    @Test
    void aCallOnThisSkipsTheAspect() {
        try (var context = new AnnotationConfigApplicationContext(ShelfAuditConfig.class)) {
            ShelfAudit audit = context.getBean(ShelfAudit.class);
            assertThat(AopUtils.isAopProxy(audit)).isTrue();

            assertThat(audit.countAll(List.of("RR-SKU-0042", "RR-SKU-0107"))).isEqualTo(2);

            MethodTimings timings = context.getBean(MethodTimings.class);
            assertThat(timings.count("ShelfAudit.countAll")).as("called through the proxy").isEqualTo(1);
            assertThat(timings.count("ShelfAudit.count")).as("called on this, twice").isZero();
        }
    }

    @Test
    void fixOneImportFromAnotherBeanTimesEveryOrder() {
        try (var context = Contexts.start("dev")) {
            List<String> upiRefs = context.getBean(OrderImporter.class).importAll(List.of(
                    new OrderRequest("RR-HYD-2027-000801", "Meera", new BigDecimal("499.00")),
                    new OrderRequest("RR-HYD-2027-000802", "Meera", new BigDecimal("612.50")),
                    new OrderRequest("RR-HYD-2027-000803", "Meera", new BigDecimal("358.25"))));

            assertThat(upiRefs).containsExactly("FAKE-000801", "FAKE-000802", "FAKE-000803");
            assertThat(context.getBean(MethodTimings.class).count("OrderService.place")).isEqualTo(3);
        }
    }

    // STEP 7: a test that proves repeat() now calls place() through the proxy

    @Test
    void fixTwoRepeatCallsPlaceThroughTheProxy() {
        try (var context = Contexts.start("dev")) {
            OrderRequest rohan = new OrderRequest("RR-BLR-2027-000456", "Rohan", new BigDecimal("267.75"));

            assertThat(context.getBean(OrderService.class).repeat(rohan, "RR-BLR-2027-000457")).isEqualTo("FAKE-000457");
            assertThat(context.getBean(MethodTimings.class).count("OrderService.place")).isEqualTo(1);
        }
    }
}
