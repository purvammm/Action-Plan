package in.rasoirush.order;

import static in.rasoirush.order.Customers.ANANYA;
import static in.rasoirush.order.Customers.signedIn;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** What the order pages show to their owner, and that they need a token. */
@OrderServiceTest
class OrderApiTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void ananyaSeesHerTwentyOrdersNewestFirst() {
        MvcTestResult page = mvc.get().uri("/orders").with(signedIn(ANANYA)).exchange();

        assertThat(page).hasStatusOk().bodyJson().extractingPath("$.length()").isEqualTo(20);
        assertThat(page).bodyJson().extractingPath("$[0].orderNumber").isEqualTo("RR-PNQ-2027-000120");
    }

    @Test
    void anOrderShowsItsLines() {
        assertThat(mvc.get().uri("/orders/1").with(signedIn(ANANYA)))
                .hasStatusOk()
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"id": 1, "orderNumber": "RR-PNQ-2027-000101", "storeCode": "PNQ-BANER",
                         "lines": [{"sku": "RR-SKU-0230", "quantity": 1}, {"sku": "RR-SKU-0311", "quantity": 2}]}""");
    }

    @Test
    void withoutATokenTheOrdersAre401() {
        assertThat(mvc.get().uri("/orders")).hasStatus(HttpStatus.UNAUTHORIZED);
    }
}
