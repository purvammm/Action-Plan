package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import in.rasoirush.order.Orders.NewOrder;
import in.rasoirush.order.clients.Clients.CatalogueClient;
import in.rasoirush.order.clients.Clients.CatalogueClient.Product;
import in.rasoirush.order.clients.Clients.InventoryClient;
import in.rasoirush.order.clients.Clients.InventoryClient.Reservation;
import in.rasoirush.order.clients.Clients.PaymentClient;
import in.rasoirush.order.clients.Clients.PaymentClient.Payment;
import in.rasoirush.order.saga.PlaceOrderSaga;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;

// The saga against a real PostgreSQL and Kafka, with the three callees mocked.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE, properties = {
        "spring.flyway.default-schema=order_test", "spring.datasource.hikari.schema=order_test", "rr.saga.retry-millis=3600000"})
@Import(TestcontainersConfiguration.class)
class PlaceOrderSagaTest {

    static final String topic = "order-events-test-" + UUID.randomUUID();

    @DynamicPropertySource
    static void topic(DynamicPropertyRegistry registry) {
        registry.add("rr.topics.order-events", () -> topic);
    }

    @MockitoBean
    CatalogueClient catalogue;

    @MockitoBean
    InventoryClient inventory;

    @MockitoBean
    PaymentClient payments;

    @Autowired
    Orders orders;

    @Autowired
    PlaceOrderSaga saga;

    @Autowired
    JdbcClient jdbc;

    String customer;

    @BeforeEach
    void milkCostsThirtyRupees() {
        customer = "test-" + UUID.randomUUID().toString().substring(0, 8);
        when(catalogue.product("RR-SKU-0042")).thenReturn(new Product("RR-SKU-0042", "Toned milk 500 ml", new BigDecimal("30.00")));
        when(inventory.reserve(anyString(), any())).thenReturn(new Reservation("x", "PNQ-BANER", "RR-SKU-0042", 2, "RESERVED"));
    }

    private String place(String vpa) {
        String orderId = orders.accept(UUID.randomUUID().toString(), new NewOrder(customer, "PNQ-BANER", "RR-SKU-0042", 2, vpa))
                .order().orderId();
        saga.drive(orderId);
        return orderId;
    }

    private String status(String orderId) {
        return orders.find(orderId).orElseThrow().status();
    }

    private String sagaState(String orderId) {
        return jdbc.sql("select state from saga where order_id = ?").param(orderId).query(String.class).single();
    }

    private List<String> events(String orderId) {
        return jdbc.sql("select event_type from outbox where aggregate_id = ? order by id").param(orderId).query(String.class).list();
    }

    private static ResponseEntity<Payment> captured(String orderId) {
        return ResponseEntity.status(HttpStatus.CREATED).body(new Payment(orderId, "CAPTURED", new BigDecimal("60.00"), "PSU-" + orderId));
    }

    @Test
    void theHappyPathConfirmsAndPublishesTwoEvents() {
        when(payments.pay(anyString(), any())).thenAnswer(call -> captured(call.getArgument(0)));

        String orderId = place("ananya@upi");

        assertThat(orderId).matches("RR-PNQ-\\d{4}-\\d{6}");
        assertThat(status(orderId)).isEqualTo("CONFIRMED");
        assertThat(orders.find(orderId).orElseThrow().total()).isEqualByComparingTo("60.00");
        assertThat(events(orderId)).containsExactly("OrderPlaced", "OrderConfirmed");
        await().atMost(Duration.ofSeconds(15)).until(() -> jdbc.sql(
                "select count(*) from outbox where aggregate_id = ? and published_at is null").param(orderId).query(Long.class).single() == 0);
    }

    @Test
    void outOfStockCancelsWithoutCharging() {
        when(inventory.reserve(anyString(), any())).thenThrow(HttpClientErrorException.create(HttpStatus.CONFLICT, "Conflict", null, null, null));

        String orderId = place("rohan@upi");

        assertThat(status(orderId)).isEqualTo("CANCELLED");
        assertThat(orders.find(orderId).orElseThrow().reason()).isEqualTo("out of stock");
        verify(payments, never()).pay(anyString(), any());
    }

    @Test
    void aDeclinedPaymentReleasesTheStock() {
        when(payments.pay(anyString(), any())).thenThrow(HttpClientErrorException.create(HttpStatus.PAYMENT_REQUIRED, "Payment Required", null, null, null));
        when(payments.refund(anyString())).thenReturn(new Payment("x", "DECLINED", new BigDecimal("60.00"), null));

        String orderId = place("blocked.payer@upi");

        assertThat(sagaState(orderId)).isEqualTo("CANCELLED");
        assertThat(orders.find(orderId).orElseThrow().reason()).isEqualTo("payment declined");
        verify(inventory).release("PNQ-BANER", orderId);
        assertThat(events(orderId)).containsExactly("OrderPlaced", "OrderCancelled");
    }

    @Test
    void aPaymentTimeoutWaitsThenCompletesWithTheSameKey() {
        when(payments.pay(anyString(), any()))
                .thenReturn(ResponseEntity.status(HttpStatus.ACCEPTED).body(new Payment("x", "PENDING", new BigDecimal("30.00"), null)))
                .thenAnswer(call -> captured(call.getArgument(0)));

        String orderId = place("meera@upi");
        assertThat(sagaState(orderId)).isEqualTo("PAYMENT_PENDING");
        assertThat(status(orderId)).isEqualTo("PENDING");

        saga.drive(orderId);

        assertThat(status(orderId)).isEqualTo("CONFIRMED");
        verify(payments, org.mockito.Mockito.times(2)).pay(eq(orderId), any());
    }

    @Test
    void anInventoryOutageLeavesTheOrderWaitingNotLost() {
        when(inventory.reserve(anyString(), any())).thenThrow(new ResourceAccessException("Connection refused"))
                .thenReturn(new Reservation("x", "PNQ-BANER", "RR-SKU-0042", 2, "RESERVED"));
        when(payments.pay(anyString(), any())).thenAnswer(call -> captured(call.getArgument(0)));

        String orderId = place("ananya@upi");
        assertThat(sagaState(orderId)).isEqualTo("STARTED");

        saga.drive(orderId);

        assertThat(status(orderId)).isEqualTo("CONFIRMED");
    }

    @Test
    void theSameIdempotencyKeyPlacesOneOrder() {
        String key = UUID.randomUUID().toString();
        var first = orders.accept(key, new NewOrder(customer, "BLR-HSR", "RR-SKU-0042", 1, "rohan@upi"));
        var retry = orders.accept(key, new NewOrder(customer, "BLR-HSR", "RR-SKU-0042", 1, "rohan@upi"));

        assertThat(retry.replayed()).isTrue();
        assertThat(retry.order().orderId()).isEqualTo(first.order().orderId());
        assertThat(jdbc.sql("select count(*) from orders where idempotency_key = ?").param(key).query(Long.class).single()).isEqualTo(1);
    }
}
