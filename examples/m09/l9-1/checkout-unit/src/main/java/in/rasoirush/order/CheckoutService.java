package in.rasoirush.order;

import in.rasoirush.order.Checkout.Cart;
import in.rasoirush.order.Checkout.Order;
import in.rasoirush.order.Checkout.OrderNumbers;
import in.rasoirush.order.Checkout.OrderRepository;
import in.rasoirush.order.Checkout.OutOfStockException;
import in.rasoirush.order.Checkout.PaymentDeclinedException;
import in.rasoirush.order.Checkout.PaymentGateway;
import in.rasoirush.order.Checkout.PaymentRequest;
import in.rasoirush.order.Checkout.PaymentStatus;
import in.rasoirush.order.Checkout.StockClient;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

public class CheckoutService {

    static final Duration PROMISE = Duration.ofMinutes(20);

    private final StockClient stock;
    private final PaymentGateway paySetu;
    private final OrderRepository orders;
    private final OrderNumbers numbers;
    private final DeliveryFeePolicy fees;
    private final Clock clock;

    public CheckoutService(StockClient stock, PaymentGateway paySetu, OrderRepository orders,
                           OrderNumbers numbers, DeliveryFeePolicy fees, Clock clock) {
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
        String orderId = numbers.next(cart.storeCode());
        if (!stock.reserve(orderId, cart.lines())) {
            throw new OutOfStockException(orderId);
        }
        BigDecimal total = cart.subtotal().add(fees.feeFor(cart.subtotal()));
        // The order id doubles as PaySetu's idempotency key, so a retried call cannot charge twice.
        PaymentStatus status = paySetu.collect(new PaymentRequest(orderId, total, cart.upiVpa(), orderId));
        if (status == PaymentStatus.DECLINED) {
            stock.release(orderId);
            throw new PaymentDeclinedException(orderId);
        }
        Instant placedAt = Instant.now(clock);
        return orders.save(new Order(orderId, cart.customer(), total, placedAt, placedAt.plus(PROMISE)));
    }
}
