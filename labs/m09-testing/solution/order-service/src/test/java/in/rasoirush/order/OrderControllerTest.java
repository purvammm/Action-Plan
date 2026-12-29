package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.BDDMockito.then;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

import in.rasoirush.order.domain.Checkout.OutOfStockException;
import in.rasoirush.order.domain.CheckoutService;
import in.rasoirush.order.domain.Order;
import in.rasoirush.order.domain.OrderStatus;
import in.rasoirush.order.domain.Ports.Orders;

/** The web layer alone: request mapping, validation, JSON and problem details. No database, no PaySetu. */
@WebMvcTest(OrderController.class)
class OrderControllerTest {

    static final String ANANYAS_CART = """
            {"customer": "Ananya", "storeCode": "PNQ-BANER", "upiVpa": "ananya@paysetu",
             "lines": [{"sku": "RR-SKU-0042", "name": "Toned milk 500 ml", "quantity": 2, "unitPrice": 30.00}]}""";
    static final Order PENDING = new Order("RR-PNQ-2027-000123", "Ananya", "PNQ-BANER", new BigDecimal("95.00"),
            OrderStatus.PAYMENT_PENDING, Instant.parse("2027-10-25T13:40:00Z"), Instant.parse("2027-10-25T14:00:00Z"));

    @Autowired
    MockMvcTester mvc;

    @MockitoBean
    CheckoutService checkout;   // replaces the real bean in this slice

    @MockitoBean
    Orders orders;

    @Test
    void aPlacedOrderIs201WithItsLocation() {
        given(checkout.placeOrder(any())).willReturn(PENDING);

        assertThat(mvc.post().uri("/orders").contentType(MediaType.APPLICATION_JSON).content(ANANYAS_CART))
                .hasStatus(HttpStatus.CREATED)
                .hasHeader("Location", "/orders/RR-PNQ-2027-000123")
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"orderNumber": "RR-PNQ-2027-000123", "status": "PAYMENT_PENDING", "total": 95.00}""");
    }

    // STEP 3: a bad request never reaches the domain, and the error catalogue's problem details.
    @Test
    void anInvalidVpaIs400AndNeverReachesCheckout() {
        assertThat(mvc.post().uri("/orders").contentType(MediaType.APPLICATION_JSON)
                .content(ANANYAS_CART.replace("ananya@paysetu", "not a vpa")))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
        then(checkout).shouldHaveNoInteractions();
    }

    @Test
    void soldOutIs409WithAProblemDetail() {
        given(checkout.placeOrder(any())).willThrow(new OutOfStockException("RR-PNQ-2027-000124"));

        assertThat(mvc.post().uri("/orders").contentType(MediaType.APPLICATION_JSON).content(ANANYAS_CART))
                .hasStatus(HttpStatus.CONFLICT)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/out-of-stock", "status": 409}""");
    }

    @Test
    void anUnknownOrderIs404WithAProblemDetail() {
        given(orders.find("RR-PNQ-2027-999999")).willReturn(Optional.empty());

        assertThat(mvc.get().uri("/orders/RR-PNQ-2027-999999"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/order-not-found", "status": 404}""");
    }
}
