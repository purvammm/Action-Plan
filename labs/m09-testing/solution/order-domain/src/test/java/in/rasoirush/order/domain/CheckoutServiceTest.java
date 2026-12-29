package in.rasoirush.order.domain;

import static in.rasoirush.order.domain.CartBuilder.aCart;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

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

import in.rasoirush.order.domain.Checkout.Cart;
import in.rasoirush.order.domain.Checkout.CollectOutcome;
import in.rasoirush.order.domain.Checkout.OutOfStockException;
import in.rasoirush.order.domain.Checkout.PaymentDeclinedException;
import in.rasoirush.order.domain.Checkout.PaymentRequest;
import in.rasoirush.order.domain.Checkout.UnknownOrderException;
import in.rasoirush.order.domain.Ports.PaymentGateway;
import in.rasoirush.order.domain.Ports.StockClient;

@ExtendWith(MockitoExtension.class)   // strict stubs: an unused stubbing fails the test
@DisplayName("Checkout at 19:10 IST for Ananya (2 x toned milk: ₹60.00 + ₹35.00 peak fee)")
class CheckoutServiceTest {

    static final String ORDER = "RR-PNQ-2027-000123";
    static final Clock CLOCK = Clock.fixed(Instant.parse("2027-10-25T13:40:00Z"), ZoneId.of("Asia/Kolkata"));

    @Mock StockClient stock;            // remote inventory-service: a mock
    @Mock PaymentGateway paySetu;       // remote PaySetu: a mock
    @Captor ArgumentCaptor<PaymentRequest> sent;
    InMemoryOrders orders = new InMemoryOrders();   // a port we own: a fake
    CheckoutService checkout;
    Cart cart = aCart().withTonedMilk(2).build();

    @BeforeEach
    void wire() {
        checkout = new CheckoutService(stock, paySetu, orders, store -> ORDER, new DeliveryFeePolicy(CLOCK), CLOCK);
    }

    @Nested
    @DisplayName("when the stock is there")
    class InStock {

        @BeforeEach
        void reserved() {
            when(stock.reserve(eq(ORDER), eq("PNQ-BANER"), anyList())).thenReturn(true);
        }

        @Test
        @DisplayName("asks PaySetu once for ₹95.00, keyed by the order number")
        void chargesOnce() {
            when(paySetu.collect(any())).thenReturn(CollectOutcome.PENDING);

            checkout.placeOrder(cart);

            verify(paySetu).collect(sent.capture());
            assertThat(sent.getValue().amount()).isEqualByComparingTo("95.00");
            assertThat(sent.getValue().idempotencyKey()).isEqualTo(ORDER);
            assertThat(sent.getValue().upiVpa()).isEqualTo("ananya@paysetu");
        }

        // STEP 2: what the saved order looks like, an UNKNOWN collect, and a decline.
        @Test
        @DisplayName("saves the order as pending, promised for 19:30 IST")
        void savesPendingOrder() {
            when(paySetu.collect(any())).thenReturn(CollectOutcome.PENDING);

            Order order = checkout.placeOrder(cart);

            assertThat(order.status()).isEqualTo(OrderStatus.PAYMENT_PENDING);
            assertThat(order.placedAt()).isEqualTo(Instant.parse("2027-10-25T13:40:00Z"));
            assertThat(order.promisedBy()).isEqualTo(Instant.parse("2027-10-25T14:00:00Z"));
            assertThat(order.total()).isEqualByComparingTo("95.00");
            assertThat(orders.find(ORDER)).contains(order);
        }

        @Test
        @DisplayName("an UNKNOWN collect also waits for the callback, and is not sent again")
        void unknownCollectWaits() {
            when(paySetu.collect(any())).thenReturn(CollectOutcome.UNKNOWN);

            assertThat(checkout.placeOrder(cart).status()).isEqualTo(OrderStatus.PAYMENT_PENDING);
            verify(paySetu).collect(any());
            verify(stock, never()).release(any(), any());
        }

        @Test
        @DisplayName("a decline releases the stock and saves nothing")
        void declineReleasesStock() {
            when(paySetu.collect(any())).thenReturn(CollectOutcome.DECLINED);

            assertThatThrownBy(() -> checkout.placeOrder(cart))
                    .isInstanceOf(PaymentDeclinedException.class)
                    .hasMessageContaining(ORDER);

            InOrder sequence = inOrder(stock, paySetu);
            sequence.verify(stock).reserve(eq(ORDER), eq("PNQ-BANER"), anyList());
            sequence.verify(paySetu).collect(any());
            sequence.verify(stock).release(ORDER, "PNQ-BANER");
            assertThat(orders.count()).isZero();
        }
    }

    @Test
    @DisplayName("out of stock: PaySetu is never asked")
    void outOfStockNeverCharges() {
        when(stock.reserve(eq(ORDER), eq("PNQ-BANER"), anyList())).thenReturn(false);

        assertThatThrownBy(() -> checkout.placeOrder(cart)).isInstanceOf(OutOfStockException.class);
        verifyNoInteractions(paySetu);
        assertThat(orders.count()).isZero();
    }

    @Test
    @DisplayName("an empty cart reserves nothing and charges nothing")
    void emptyCart() {
        assertThatThrownBy(() -> checkout.placeOrder(aCart().build())).isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(stock, paySetu);
    }

    @Nested
    @DisplayName("when PaySetu's callback arrives")
    class Callbacks {

        Order pending;

        @BeforeEach
        void placed() {
            when(stock.reserve(eq(ORDER), eq("PNQ-BANER"), anyList())).thenReturn(true);
            when(paySetu.collect(any())).thenReturn(CollectOutcome.PENDING);
            pending = checkout.placeOrder(cart);
        }

        @Test
        @DisplayName("a capture in time confirms and saves the order")
        void capture() {
            Order confirmed = checkout.paymentCaptured(ORDER, pending.placedAt().plusSeconds(120));

            assertThat(confirmed.status()).isEqualTo(OrderStatus.CONFIRMED);
            assertThat(orders.find(ORDER)).contains(confirmed);
        }

        @Test
        @DisplayName("a failure cancels the order and releases the stock, once")
        void failure() {
            Order cancelled = checkout.paymentFailed(ORDER);

            assertThat(cancelled.status()).isEqualTo(OrderStatus.CANCELLED);
            assertThat(orders.find(ORDER)).contains(cancelled);
            verify(stock).release(ORDER, "PNQ-BANER");

            checkout.paymentFailed(ORDER);   // PaySetu may repeat a callback: nothing is released again
            verify(stock).release(ORDER, "PNQ-BANER");
        }

        @Test
        @DisplayName("a callback for an unknown order is refused")
        void unknownOrder() {
            assertThatThrownBy(() -> checkout.paymentCaptured("RR-PNQ-2027-999999", Instant.EPOCH))
                    .isInstanceOf(UnknownOrderException.class);
            assertThatThrownBy(() -> checkout.paymentFailed("RR-PNQ-2027-999999"))
                    .isInstanceOf(UnknownOrderException.class);
        }
    }
}
