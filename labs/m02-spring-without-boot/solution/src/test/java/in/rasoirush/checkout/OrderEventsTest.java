package in.rasoirush.checkout;

import static org.assertj.core.api.Assertions.assertThat;

import in.rasoirush.checkout.order.OrderNotifications;
import in.rasoirush.checkout.order.OrderRequest;
import in.rasoirush.checkout.order.OrderService;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class OrderEventsTest {

    private static final OrderRequest ANANYA = new OrderRequest("RR-PNQ-2027-000123", "Ananya", new BigDecimal("187.75"));

    @Test
    void placingAnOrderPublishesOneOrderPlacedEvent() {
        try (var context = Contexts.start("dev")) {
            context.getBean(OrderService.class).place(ANANYA);

            assertThat(context.getBean(OrderNotifications.class).sent())
                    .singleElement()
                    .satisfies(sms -> {
                        assertThat(sms.to()).isEqualTo("Ananya");
                        assertThat(sms.text()).isEqualTo("RR-PNQ-2027-000123 placed, ₹187.75 paid, UPI ref FAKE-000123");
                    });
        }
    }

    @Test
    void theListenerRunsInTheCallersThreadBeforePlaceReturns() {
        try (var context = Contexts.start("dev")) {
            OrderNotifications notifications = context.getBean(OrderNotifications.class);
            context.getBean(OrderService.class).place(ANANYA);

            // no executor: publishEvent called the listener directly, in this thread
            assertThat(notifications.sent()).hasSize(1);
            assertThat(notifications.sent().getFirst().thread()).isEqualTo(Thread.currentThread().getName());
        }
    }
}
