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

        // STEP 2: the saved order (status, placedAt, promisedBy 20 minutes later, total, in orders), an
        // UNKNOWN collect (still PAYMENT_PENDING, collect called once, no release), and a decline
        // (PaymentDeclinedException, then reserve, collect and release in that order, nothing saved).
    }

    @Test
    @DisplayName("out of stock: PaySetu is never asked")
    void outOfStockNeverCharges() {
        when(stock.reserve(eq(ORDER), eq("PNQ-BANER"), anyList())).thenReturn(false);

        assertThatThrownBy(() -> checkout.placeOrder(cart)).isInstanceOf(OutOfStockException.class);
        verifyNoInteractions(paySetu);
        assertThat(orders.count()).isZero();
    }

    // STEP 2: an empty cart (IllegalArgumentException, no interactions), and a @Nested class for PaySetu's
    // callbacks through the service: a capture in time confirms and saves, a failure cancels and
    // releases the stock exactly once even when PaySetu repeats it, an unknown order is refused.
}
