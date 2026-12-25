package in.rasoirush.order;

import static in.rasoirush.order.CartBuilder.aCart;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import in.rasoirush.order.Checkout.Cart;
import in.rasoirush.order.Checkout.Order;
import in.rasoirush.order.Checkout.OutOfStockException;
import in.rasoirush.order.Checkout.PaymentDeclinedException;
import in.rasoirush.order.Checkout.PaymentGateway;
import in.rasoirush.order.Checkout.PaymentRequest;
import in.rasoirush.order.Checkout.PaymentStatus;
import in.rasoirush.order.Checkout.StockClient;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)   // strict stubs by default: unused stubbings fail the test
@DisplayName("Checkout for Ananya (2 x toned milk, ₹60.00 + ₹25.00 fee)")
class CheckoutServiceTest {

    static final String ORDER_ID = "RR-PNQ-2027-000123";
    // 19:10 IST on 25 October 2027, fixed: the test never reads the real clock.
    static final Clock CLOCK = Clock.fixed(Instant.parse("2027-10-25T13:40:00Z"), ZoneId.of("Asia/Kolkata"));

    @Mock StockClient stock;            // remote inventory-service: a mock
    @Mock PaymentGateway paySetu;       // remote PaySetu: a mock
    @Captor ArgumentCaptor<PaymentRequest> sent;
    InMemoryOrders orders = new InMemoryOrders();   // our own port: a fake
    CheckoutService checkout;
    Cart cart = aCart().withTonedMilk(2).build();

    @BeforeEach
    void wire() {
        checkout = new CheckoutService(stock, paySetu, orders, store -> ORDER_ID, new DeliveryFeePolicy(CLOCK), CLOCK);
    }

    @Nested
    @DisplayName("when PaySetu captures the payment")
    class Captured {

        @BeforeEach
        void stockAndPaymentSucceed() {
            when(stock.reserve(eq(ORDER_ID), anyList())).thenReturn(true);
            when(paySetu.collect(any())).thenReturn(PaymentStatus.CAPTURED);
        }

        @Test
        @DisplayName("charges ₹85.00 once, keyed by the order id")
        void chargesOnce() {
            checkout.placeOrder(cart);

            verify(paySetu).collect(sent.capture());
            System.out.println(">> sent to PaySetu: " + sent.getValue());
            assertThat(sent.getValue().amount()).isEqualByComparingTo("85.00");
            assertThat(sent.getValue().idempotencyKey()).isEqualTo(ORDER_ID);
        }

        @Test
        @DisplayName("promises delivery by 19:30 IST and saves the order")
        void promisesTwentyMinutes() {
            Order order = checkout.placeOrder(cart);

            assertThat(order.promisedBy()).isEqualTo(Instant.parse("2027-10-25T14:00:00Z"));
            assertThat(orders.find(ORDER_ID)).contains(order);
        }
    }

    @Nested
    @DisplayName("when PaySetu declines")
    class Declined {

        @Test
        @DisplayName("releases the reserved stock and saves nothing")
        void releasesStock() {
            when(stock.reserve(eq(ORDER_ID), anyList())).thenReturn(true);
            when(paySetu.collect(any())).thenReturn(PaymentStatus.DECLINED);

            assertThatThrownBy(() -> checkout.placeOrder(cart))
                    .isInstanceOf(PaymentDeclinedException.class)
                    .hasMessageContaining(ORDER_ID);

            InOrder sequence = inOrder(stock, paySetu);
            sequence.verify(stock).reserve(eq(ORDER_ID), anyList());
            sequence.verify(paySetu).collect(any());
            sequence.verify(stock).release(ORDER_ID);
            assertThat(orders.count()).isZero();
        }
    }

    @Nested
    @DisplayName("when the store is out of stock")
    class OutOfStock {

        @Test
        @DisplayName("never calls PaySetu")
        void neverCharges() {
            when(stock.reserve(eq(ORDER_ID), anyList())).thenReturn(false);

            assertThatThrownBy(() -> checkout.placeOrder(cart)).isInstanceOf(OutOfStockException.class);
            verifyNoInteractions(paySetu);
        }
    }
}
