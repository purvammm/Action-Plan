package in.rasoirush.order.domain;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

import in.rasoirush.order.domain.Checkout.Cart;
import in.rasoirush.order.domain.Checkout.CollectOutcome;
import in.rasoirush.order.domain.Checkout.OutOfStockException;
import in.rasoirush.order.domain.Checkout.PaymentDeclinedException;
import in.rasoirush.order.domain.Checkout.PaymentRequest;
import in.rasoirush.order.domain.Checkout.UnknownOrderException;
import in.rasoirush.order.domain.Ports.OrderNumbers;
import in.rasoirush.order.domain.Ports.Orders;
import in.rasoirush.order.domain.Ports.PaymentGateway;
import in.rasoirush.order.domain.Ports.StockClient;

/** Places an order: reserve stock, add the delivery fee, ask PaySetu to collect, then wait for its callback. */
public class CheckoutService {

    static final Duration PROMISE = Duration.ofMinutes(20);

    private final StockClient stock;
    private final PaymentGateway paySetu;
    private final Orders orders;
    private final OrderNumbers numbers;
    private final DeliveryFeePolicy fees;
    private final Clock clock;

    public CheckoutService(StockClient stock, PaymentGateway paySetu, Orders orders, OrderNumbers numbers,
                           DeliveryFeePolicy fees, Clock clock) {
        this.stock = stock;
        this.paySetu = paySetu;
        this.orders = orders;
        this.numbers = numbers;
        this.fees = fees;
        this.clock = clock;
    }

    public Order placeOrder(Cart cart) {
        if (cart.lines().isEmpty()) {
            throw new IllegalArgumentException("cart is empty");
        }
        String orderNumber = numbers.next(cart.storeCode());
        if (!stock.reserve(orderNumber, cart.storeCode(), cart.lines())) {
            throw new OutOfStockException(orderNumber);
        }
        BigDecimal subtotal = cart.subtotal();
        BigDecimal total = subtotal.add(fees.feeFor(subtotal));
        CollectOutcome outcome = paySetu.collect(new PaymentRequest(orderNumber, total, cart.upiVpa(), orderNumber));
        if (outcome == CollectOutcome.DECLINED) {
            stock.release(orderNumber, cart.storeCode());
            throw new PaymentDeclinedException(orderNumber);
        }
        // PENDING and UNKNOWN both wait for the callback: an UNKNOWN collect is never sent twice.
        Instant placedAt = Instant.now(clock);
        return orders.save(new Order(orderNumber, cart.customer(), cart.storeCode(), total, OrderStatus.PAYMENT_PENDING,
                placedAt, placedAt.plus(PROMISE)));
    }

    public Order paymentCaptured(String orderNumber, Instant capturedAt) {
        Order order = orders.find(orderNumber).orElseThrow(() -> new UnknownOrderException(orderNumber));
        return orders.save(order.paymentCaptured(capturedAt));
    }

    public Order paymentFailed(String orderNumber) {
        Order order = orders.find(orderNumber).orElseThrow(() -> new UnknownOrderException(orderNumber));
        Order next = order.paymentFailed();
        if (next.status() != order.status()) {
            stock.release(orderNumber, order.storeCode());
        }
        return orders.save(next);
    }
}
