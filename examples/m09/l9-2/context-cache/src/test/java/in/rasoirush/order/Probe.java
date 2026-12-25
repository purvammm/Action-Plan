package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.springframework.test.web.servlet.assertj.MockMvcTester;

// Shared by every test class: one real request, then a line saying which context served it.
final class Probe {

    private Probe() {
    }

    static void order(MockMvcTester mvc, CallbackPoller poller, Object test, double nightSurcharge) {
        assertThat(mvc.get().uri("/orders/RR-PNQ-2027-000123"))
                .hasStatusOk()
                .bodyJson().extractingPath("$.nightSurcharge").isEqualTo(nightSurcharge);
        System.out.printf(">> %-20s ran on context #%d%n", test.getClass().getSimpleName(), poller.context());
    }
}
