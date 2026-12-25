package in.rasoirush.order;

import static in.rasoirush.order.CartBuilder.aCart;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import in.rasoirush.order.Checkout.PaymentGateway;
import in.rasoirush.order.Checkout.PaymentRequest;
import in.rasoirush.order.Checkout.PaymentStatus;
import in.rasoirush.order.Checkout.StockClient;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

// Every test here fails on purpose: read the message each tool gives you.
@ExtendWith(MockitoExtension.class)
@TestMethodOrder(MethodOrderer.MethodName.class)
class FailuresThatTeachTest {

    static final String ORDER_ID = "RR-PNQ-2027-000123";
    static final Clock CLOCK = Clock.fixed(Instant.parse("2027-10-25T13:40:00Z"), ZoneId.of("Asia/Kolkata"));

    @Mock StockClient stock;
    @Mock PaymentGateway paySetu;
    CheckoutService checkout;

    @BeforeEach
    void wire() {
        checkout = new CheckoutService(stock, paySetu, new InMemoryOrders(), store -> ORDER_ID,
                new DeliveryFeePolicy(CLOCK), CLOCK);
    }

    @Test
    void a_freeDeliveryComparedWithIsEqualTo() {
        BigDecimal fee = new DeliveryFeePolicy(CLOCK).feeFor(new BigDecimal("450.00"));
        assertThat(fee).isEqualTo(BigDecimal.ZERO);           // BigDecimal.equals compares the scale too
    }

    @Test
    void b_stubThatNothingUses() {
        when(stock.reserve(eq(ORDER_ID), anyList())).thenReturn(true);
        when(paySetu.collect(any())).thenReturn(PaymentStatus.CAPTURED);
        assertThatThrownBy(() -> checkout.placeOrder(aCart().build()))   // empty cart: fails before any call
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void c_stubForAnotherOrder() {
        when(stock.reserve(eq("RR-PNQ-2027-000999"), anyList())).thenReturn(true);
        checkout.placeOrder(aCart().withTonedMilk(2).build());
    }

    @Test
    void d_verifyWithTheWrongScale() {
        when(stock.reserve(eq(ORDER_ID), anyList())).thenReturn(true);
        when(paySetu.collect(any())).thenReturn(PaymentStatus.CAPTURED);
        checkout.placeOrder(aCart().withTonedMilk(2).build());
        verify(paySetu).collect(new PaymentRequest(ORDER_ID, new BigDecimal("85"), "ananya@paysetu", ORDER_ID));
    }
}
