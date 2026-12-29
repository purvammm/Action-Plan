package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.json.JsonTest;
import org.springframework.boot.test.json.JacksonTester;

import in.rasoirush.order.domain.OrderStatus;

/** Only the application's JSON mapper: what the API writes and reads. */
@JsonTest
class OrderJsonTest {

    @Autowired
    JacksonTester<OrderView> view;

    @Autowired
    JacksonTester<PlaceOrderRequest> request;

    @Test
    void writesMoneyAsANumberAndTimesAsIso8601() throws Exception {
        OrderView order = new OrderView("RR-PNQ-2027-000123", "Ananya", "PNQ-BANER", new BigDecimal("95.00"),
                OrderStatus.PAYMENT_PENDING, Instant.parse("2027-10-25T13:40:00Z"), Instant.parse("2027-10-25T14:00:00Z"));

        assertThat(view.write(order)).hasJsonPathNumberValue("$.total")
                .extractingJsonPathStringValue("$.promisedBy").isEqualTo("2027-10-25T14:00:00Z");
    }

    @Test
    void readsACartAndKeepsPaiseExact() throws Exception {
        PlaceOrderRequest cart = request.parseObject(OrderControllerTest.ANANYAS_CART);

        assertThat(cart.toCart().subtotal()).isEqualByComparingTo("60.00");
        assertThat(cart.lines()).singleElement().extracting(PlaceOrderRequest.Line::quantity).isEqualTo(2);
    }
}
