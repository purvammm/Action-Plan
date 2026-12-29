package in.rasoirush.order;

import static in.rasoirush.order.Customers.ANANYA;
import static in.rasoirush.order.Customers.signedIn;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import in.rasoirush.order.StatementLog.Recording;

/** Written first, red on the starter (21 statements): the order list must not grow with the orders. */
@OrderServiceTest
class OrderListQueryCountTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void ananyasTwentyOrdersTakeAtMostThreeStatements() {
        Recording<MvcTestResult> listing = StatementLog.record(() -> mvc.get().uri("/orders").with(signedIn(ANANYA)).exchange());

        System.out.printf(">> GET /orders as ananya: %d SQL statement(s): %s%n", listing.count(), listing.breakdown());
        // The page must still be complete: a "fix" that stops loading the lines is not a fix.
        assertThat(listing.result()).hasStatusOk().bodyJson().extractingPath("$.length()").isEqualTo(20);
        assertThat(listing.result()).bodyJson().extractingPath("$[*].lines.length()").asArray().hasSize(20);
        assertThat(listing.count())
                .as("SQL statements for GET /orders, by shape: %s", listing.breakdown())
                .isLessThanOrEqualTo(3);
    }
}
